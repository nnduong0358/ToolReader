import {db} from '../storage/db';
import {putBlob,getBlob} from '../storage/blob-store';
import {createStage,stageRef,publishRevision,abandonStage,discardImportJob} from '../storage/staging';
import {locked} from '../storage/locks';
import {inspectSource} from './adapters/registry';
import type {ParseInput} from './adapters/adapter';
import type {ImportJob} from '../storage/job-model';
import type {DocumentRecord,SourceBlob} from '../storage/document-model';
import {SCHEMA_VERSION,type ContentRevision} from './revision';
import type {ImportMessage,ImportRequest} from '../workers/import-protocol';
import {errorMessage} from './errors';
import {TXT_TOC_VERSION} from './normalize/toc';

export interface ImportOptions {documentId?:string;encoding?:string|null;companions?:File[];allowRemoteImages?:boolean;independent?:boolean}
const running=new Map<string,{stop:()=>Promise<void>}>();
let queue=Promise.resolve();
export interface PreparedImportSource {file:File;format:DocumentRecord['format'];source:SourceBlob}
export async function prepareImportSource(file:File):Promise<PreparedImportSource>{const {format}=await inspectSource(file,file.name);return {file,format,source:await putBlob(file)};}

export async function startImport(file:File,options:ImportOptions={},prepared?:PreparedImportSource):Promise<string>{
 const {format,source}=prepared?.file===file?prepared:await prepareImportSource(file);const existing=await db.documents.where('sourceHash').equals(source.hash).first();
 if(existing&&!options.documentId&&!options.independent)return existing.id;
 const documentId=options.documentId??crypto.randomUUID();const old=await db.documents.get(documentId);
 if(old&&old.sourceHash!==source.hash)throw Error('Tệp nguồn không khớp với truyện.');
 if(options.documentId)for(const previous of await db.jobs.where('documentId').equals(documentId).toArray())if(!['ready','failed','cancelled'].includes(previous.state))await cancelImport(previous.id);
 const jobId=crypto.randomUUID(),revisionId=crypto.randomUUID(),stage=await createStage(jobId);
 const doc:DocumentRecord={id:documentId,sourceHash:source.hash,format,originalFilename:file.name,displayName:file.name.replace(/\.[^.]+$/,''),bytes:file.size,addedAt:Date.now(),lastOpenedAt:0,localState:'importing',syncEnabled:false,groupIds:[],globalDictionaryEnabled:true,...old,pendingRevisionId:revisionId,error:undefined,encodingOverride:options.encoding===null?undefined:options.encoding??old?.encodingOverride};
 if(!old?.activeRevisionId)doc.localState='importing';
 const job:ImportJob={id:jobId,documentId,format,inputHash:source.hash,state:'queued',progress:0,stageId:stage.id,revisionId,adapterVersion:'1',cancelRequested:false,createdAt:Date.now(),updatedAt:Date.now()};
 try{
  async function retainSource(record:SourceBlob){await stageRef(stage.id,record.hash);await db.refs.put({hash:record.hash,ownerType:'document',ownerId:documentId,purpose:'source'});}
  const retained=await locked(`blob:${source.hash}`,async()=>{try{const blob=await getBlob(source.hash);if(blob.size!==file.size)return false;}catch{return false;}await retainSource(source);return true;});
  if(!retained)await putBlob(file,source.hash,retainSource);
  await db.transaction('rw',db.documents,db.jobs,async()=>{await db.documents.put(doc);await db.jobs.put(job);});
  const companions=[] as NonNullable<ParseInput['companions']>;
  for(const resource of options.companions??[]){
   const path=resource.webkitRelativePath||resource.name;
   await putBlob(resource,undefined,async stored=>{await stageRef(stage.id,stored.hash);await db.transaction('rw',db.jobs,db.companions,db.refs,async()=>{await assertActive(job.id);await db.companions.put({documentId,normalizedPath:path,hash:stored.hash,mediaType:resource.type,originalReference:path});await db.refs.put({hash:stored.hash,ownerType:'document',ownerId:documentId,purpose:`companion:${path}`});});});companions.push({path,blob:resource});
  }
  const input:ParseInput={file,filename:file.name,format,sourceHash:source.hash,encoding:doc.encodingOverride,companions,allowRemoteImages:options.allowRemoteImages};
  queue=queue.catch(()=>{}).then(()=>execute(job,input));return documentId;
 }catch(error){if(!await discardImportJob(job.id,'failed',errorMessage(error))){if(!await db.documents.get(documentId))await db.refs.delete([source.hash,'document',documentId,'source']);await abandonStage(stage.id);}throw error;}
}

async function assertActive(jobId:string){const current=await db.jobs.get(jobId);if(!current||current.cancelRequested||['failed','cancelled','ready'].includes(current.state))throw Error('Tác vụ nhập đã ngừng.');}
export async function execute(job:ImportJob,input:ParseInput):Promise<void>{
 const stageId=job.stageId!,revisionId=job.revisionId!;
 const revision:ContentRevision={id:revisionId,documentId:job.documentId,sourceHash:job.inputHash!,schemaVersion:SCHEMA_VERSION,adapterVersion:'1',state:'staging',views:[],warnings:[],createdAt:Date.now(),toc:[],assetHashes:[],derivedRepresentationHashes:input.derivedHash?[input.derivedHash]:undefined};
 try{await db.transaction('rw',db.jobs,db.revisions,async()=>{await assertActive(job.id);await db.revisions.put(revision);await db.jobs.update(job.id,{state:'parsing',updatedAt:Date.now()});});}
 catch(error){await discardImportJob(job.id,'failed',errorMessage(error));return;}
 let worker:Worker;try{worker=new Worker(new URL('../workers/import.worker.ts',import.meta.url),{type:'module'});}catch(error){await discardImportJob(job.id,'failed',errorMessage(error));return;}
 await new Promise<void>(resolve=>{
  let stopped=false,chain=Promise.resolve();let watchdog:number;
  const finish=()=>{stopped=true;clearTimeout(watchdog);worker.terminate();running.delete(job.id);resolve();};
  async function fail(error:unknown){if(stopped)return;stopped=true;clearTimeout(watchdog);worker.terminate();try{await discardImportJob(job.id,'failed',errorMessage(error));}finally{finish();}}
  function activity(){clearTimeout(watchdog);watchdog=window.setTimeout(()=>enqueueFailure(Error('Bộ đọc không phản hồi. Bạn có thể thử lại.')),120000);}
  function enqueueFailure(error:unknown){worker.terminate();chain=chain.then(()=>fail(error)).catch(()=>finish());}
  running.set(job.id,{stop:async()=>{if(stopped)return;stopped=true;clearTimeout(watchdog);worker.terminate();await chain.catch(()=>{});finish();}});
  const ack=(sequence:number)=>{if(!stopped)worker.postMessage({type:'ack',sequence} satisfies ImportRequest);};
  worker.onerror=event=>enqueueFailure(event.message||'Bộ xử lý tài liệu bị lỗi.');
  worker.onmessage=(event:MessageEvent<ImportMessage>)=>{chain=chain.then(async()=>{
   if(stopped)return;const m=event.data;activity();await assertActive(job.id);
   if(m.type==='batch'){
    await db.transaction('rw',[db.jobs,db.batches,db.revisions,db.stages],async()=>{await assertActive(job.id);await db.batches.put(m.batch);const view=revision.views.find(item=>item.id===m.batch.viewId);if(view){view.batchCount=m.batch.index+1;view.blockCount=m.batch.endOrder+1;}await db.revisions.put(revision);await db.stages.update(stageId,{leaseUntil:Date.now()+30*60*1000});});ack(m.sequence);
   }else if(m.type==='asset'){
    const stored=await putBlob(m.blob,m.hash,record=>stageRef(stageId,record.hash));await db.transaction('rw',db.jobs,db.assets,async()=>{await assertActive(job.id);await db.assets.put({hash:m.hash,byteLength:stored.byteLength,mime:stored.mime,storageKey:stored.storageKey,status:'ready',sourceRef:m.sourceRef});});ack(m.sequence);
   }else if(m.type==='pdfText'){await db.transaction('rw',db.jobs,db.pdfText,async()=>{await assertActive(job.id);await db.pdfText.put(m.text);});ack(m.sequence);}
   else if(m.type==='view'){await db.transaction('rw',db.jobs,db.revisions,async()=>{await assertActive(job.id);revision.views.push(m.view);await db.revisions.put(revision);});}
   else if(m.type==='progress'){await db.transaction('rw',db.jobs,async()=>{await assertActive(job.id);await db.jobs.update(job.id,{progress:m.ratio,updatedAt:Date.now()});});}
   else if(m.type==='done'){
    await db.transaction('rw',db.jobs,async()=>{await assertActive(job.id);await db.jobs.update(job.id,{state:'validating',updatedAt:Date.now()});});revision.views=m.views;revision.toc=m.toc;revision.warnings=m.warnings;revision.encodingProfile=m.encoding;revision.assetHashes=m.assetHashes;
    if(input.format==='txt')revision.tocVersion=TXT_TOC_VERSION;
    await publishRevision(stageId,revision);finish();
   }else if(m.type==='error')await fail(m.error);
  }).catch(fail);};
  activity();worker.postMessage({type:'start',jobId:job.id,revisionId,input} satisfies ImportRequest);
 });
}
export async function cancelImport(jobId:string){if(await discardImportJob(jobId,'cancelled','Đã hủy nhập tệp.'))await running.get(jobId)?.stop();}
export async function retryImport(documentId:string,encoding?:string|null){const doc=await db.documents.get(documentId);if(!doc)throw new Error('Không tìm thấy truyện.');const blob=await getBlob(doc.sourceHash);const resources=await db.companions.where('documentId').equals(documentId).toArray();const companions=await Promise.all(resources.map(async resource=>new File([await getBlob(resource.hash)],resource.normalizedPath,{type:resource.mediaType})));return startImport(new File([blob],doc.originalFilename,{type:blob.type}),{documentId,encoding,companions});}
export async function getImportState(documentId:string){return (await db.jobs.where('documentId').equals(documentId).sortBy('createdAt')).at(-1);}
