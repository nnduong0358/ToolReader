import type {DriveProgress,FileProgress} from './progress';
import {getBlob,hashBlob} from '../storage/blob-store';
import {db} from '../storage/db';
import {DRIVE,driveFetch,getRemote,type RemoteFile} from './drive-client';
import {downloadPrivate,listKind,listPrivate,privateInfo,uploadPrivate} from './private-files';

type Pair={oldId:string;newId:string;hash:string;version?:string;copyVersion?:string;cipherHash?:string};
const checkpointKey=(account:string,id:string)=>'drive-verified:'+account+':'+id;
const pendingKey=(account:string)=>'drive-unprotected:'+account;
const version=(file:RemoteFile)=>file.version??file.modifiedTime;
async function pendingCleanup(account:string){
 return ((await db.meta.get(pendingKey(account)))?.value??[]) as Pair[];
}

async function currentCopy(account:string,pair:Pair){
 const [original,copy]=await Promise.all([getRemote(account,pair.oldId),getRemote(account,pair.newId)]);
 if(!original||!copy||copy.trashed||version(original)!==pair.version||original.appProperties?.payloadHash!==pair.hash||
    (original.sha256Checksum&&original.sha256Checksum!==pair.hash)||version(copy)!==pair.copyVersion||
    !pair.cipherHash||copy.appProperties?.toolReaderKind!=='vault-'+original.appProperties?.toolReaderKind||
    copy.appProperties?.payloadHash!==pair.cipherHash||
    (copy.sha256Checksum&&copy.sha256Checksum!==pair.cipherHash))
  throw Error('Tệp Drive đã thay đổi. Hãy đồng bộ lại trước khi dọn bản cũ.');
 return {original,copy};
}

async function verify(account:string,pair:Pair,expected:RemoteFile,signal?:AbortSignal,report?:FileProgress){
 report?.('Đang kiểm tra bản mã hóa…');
 const {original,copy}=await currentCopy(account,pair);
 if(original.trashed)throw Error('Bản cũ đã thay đổi. Hãy đồng bộ lại.');
 const info=await privateInfo(account,copy,true);
 const p=info.appProperties;
 if(!p?.cipherHash||p.legacyId!==pair.oldId||p.payloadHash!==pair.hash||
    p.documentId!==original.appProperties?.documentId||p.toolReaderKind!==original.appProperties?.toolReaderKind||
    p.sourceHash!==original.appProperties?.sourceHash||p.sourceId!==expected.appProperties?.sourceId)
  throw Error('Bản mã hóa không khớp bản cũ.');
 await downloadPrivate(account,info,signal,report);
}

export async function migrateDocuments(account:string,folder:()=>Promise<string>,progress:DriveProgress,signal:AbortSignal,allow:()=>boolean,enabled:boolean){
 const [sources,bundles,oldSources,oldBundles]=await Promise.all([
  listPrivate(account,'source'),listPrivate(account,'bundle'),listKind(account,'source'),listKind(account,'bundle')
 ]);
 if(!oldSources.length&&!oldBundles.length)return {sources,bundles,originalsToTrash:[],deferred:false};
 if(!enabled)return {sources:[...sources,...oldSources],bundles:[...bundles,...oldBundles],originalsToTrash:[],deferred:false};
 const saved=await pendingCleanup(account);
 const verified=new Map(saved.map(pair=>[pair.oldId,pair]));
 const originals=[...oldSources,...oldBundles];
 const checkpointKeys=originals.map(file=>checkpointKey(account,file.id));
 // A previous run may have stopped before publishing the cleanup list.
 const checkpoints=await db.meta.bulkGet(checkpointKeys);
 for(const record of checkpoints){
  if(record){
   const pair=record.value as Pair;
   verified.set(pair.oldId,pair);
  }
 }
 const replacements=new Map<string,RemoteFile>();
 for(const file of [...sources,...bundles]){
  const id=file.appProperties?.legacyId;
  if(id&&(!replacements.has(id)||verified.get(id)?.newId===file.id))replacements.set(id,file);
 }
 // Search indexing can lag behind an upload when the page reloads.
 for(const old of originals){
  const prior=verified.get(old.id);
  if(!prior||replacements.get(old.id)?.id===prior.newId)continue;
  signal?.throwIfAborted();
  const remote=await getRemote(account,prior.newId);
  if(!remote||remote.trashed)continue;
  const copy=await privateInfo(account,remote);
  if(copy.appProperties?.legacyId!==old.id)continue;
  replacements.set(old.id,copy);
  (copy.appProperties.toolReaderKind==='source'?sources:bundles).push(copy);
 }
 const migrated=new Map<string,RemoteFile>();
 for(const file of sources){
  const id=file.appProperties?.legacyId;
  if(id&&replacements.get(id)?.id===file.id)migrated.set(id,file);
 }
 function sourceFor(bundle:RemoteFile){
  const p=bundle.appProperties;
  if(!p?.sourceId||!p.sourceHash||!p.documentId)return;
  const source=migrated.get(p.sourceId);
  if(source?.appProperties?.documentId===p.documentId&&source.appProperties.payloadHash===p.sourceHash)
   return source;
 }
 function matchingCopy(old:RemoteFile){
  const copy=replacements.get(old.id);
  const p=copy?.appProperties,original=old.appProperties;
  const expectedSource=original?.toolReaderKind==='bundle'?sourceFor(old):undefined;
  if(p&&original&&p.payloadHash===original.payloadHash&&p.documentId===original.documentId&&
     p.toolReaderKind===original.toolReaderKind&&p.sourceHash===original.sourceHash&&
     (p.toolReaderKind!=='bundle'||expectedSource&&p.sourceId===expectedSource.id))return copy;
 }
 function pairFor(old:RemoteFile,copy:RemoteFile):Pair{
  return {oldId:old.id,newId:copy.id,hash:old.appProperties!.payloadHash,version:version(old),
   copyVersion:version(copy),cipherHash:copy.appProperties!.cipherHash};
 }
 const next:Pair[]=[];
 let parent:string|undefined;
 async function protect(old:RemoteFile,kind:'source'|'bundle',copies:RemoteFile[]){
  signal?.throwIfAborted();
  const p=old.appProperties;
  if(!p?.documentId||!p.sourceHash||!p.payloadHash||p.toolReaderKind!==kind)
   throw Error('Không xác định được bản cũ của ToolReader. Đã giữ nguyên tệp.');
  if(kind==='source'&&p.sourceHash!==p.payloadHash)throw Error('Tệp nguồn cũ của ToolReader không khớp.');
  let copy=matchingCopy(old);
  if(!copy){
   const properties:Record<string,string>={documentId:p.documentId,sourceHash:p.sourceHash,legacyId:old.id};
   if(kind==='bundle'){
    const source=sourceFor(old);
    if(!source)throw Error('Bản cũ thiếu tệp nguồn. Chưa chuyển bản cũ vào Thùng rác.');
    properties.sourceId=source.id;
    if(p.revisionId)properties.revisionId=p.revisionId;
    if(p.format)properties.format=p.format;
   }
   let local:Blob|undefined;
   // A matching Drive checksum lets us skip fetching the plaintext source.
   if(kind==='source'&&old.sha256Checksum===p.payloadHash){
    const candidate=await getBlob(p.payloadHash).catch(()=>undefined);
    if(candidate?.size===Number(old.size)&&await hashBlob(candidate)===p.payloadHash)local=candidate;
   }
   const bytes=local??await downloadPrivate(account,old,signal,progress.step);
   parent??=await folder();
   copy=await uploadPrivate(account,bytes,old.name,kind,properties,parent,signal,progress.step);
   copies.push(copy);
  }
  const pair=pairFor(old,copy);
  await verify(account,pair,copy,signal,progress.step);
  if(kind==='source')migrated.set(old.id,copy);
  await db.meta.put({key:checkpointKey(account,old.id),value:pair});
  next.push(pair);
 }
 // Sources first, then revisions from oldest to newest.
 oldBundles.sort((a,b)=>String(a.modifiedTime).localeCompare(String(b.modifiedTime)));
 // Finish every source and revision belonging to a story before counting it.
 const books=new Map<string,RemoteFile[]>();
 const toEncrypt=new Set<string>();
 const allBooks=new Set<string>();
 for(const file of [...oldSources,...oldBundles]){
  const id=file.appProperties?.documentId??file.id;
  allBooks.add(id);
  const copy=matchingCopy(file);
  const prior=verified.get(file.id);
  if(copy&&prior&&prior.newId===copy.id&&prior.hash===file.appProperties?.payloadHash&&
     prior.version===version(file)&&(!file.sha256Checksum||file.sha256Checksum===prior.hash)&&
     prior.copyVersion===version(copy)&&prior.cipherHash&&prior.cipherHash===copy.appProperties?.cipherHash&&
     (!copy.sha256Checksum||copy.sha256Checksum===prior.cipherHash)){
   next.push(pairFor(file,copy));
   continue;
  }
  if(!copy)toEncrypt.add(id);
  if(!books.has(id))books.set(id,[]);
  books.get(id)!.push(file);
 }
 if(books.size&&!allow()){
  return {sources:[...sources,...oldSources],bundles:[...bundles,...oldBundles],originalsToTrash:[],deferred:true};
 }
 // Separate verification of existing copies from encryption of missing ones.
 for(const encrypt of [true,false]){
  const total=encrypt?toEncrypt.size:books.size-toEncrypt.size;
  if(!total)continue;
  progress.batch(encrypt?'Mã hóa truyện cũ trên Drive':'Xác minh bản mã hóa trên Drive',
   total,'truyện',allBooks.size-books.size);
  for(const id of allBooks){
   const group=books.get(id);
   if(!group||toEncrypt.has(id)!==encrypt)continue;
   try{
    for(const file of group){
     if(file.appProperties?.toolReaderKind==='source')await protect(file,'source',sources);
     else await protect(file,'bundle',bundles);
    }
    progress.complete();
   }catch(e){
    if(!signal?.aborted)progress.complete(false);
    throw e;
   }
  }
 }
 if(books.size||checkpoints.some(Boolean)||JSON.stringify(next)!==JSON.stringify(saved)){
  await db.transaction('rw',db.meta,async()=>{
   await db.meta.put({key:pendingKey(account),value:next});
   await db.meta.bulkDelete(checkpointKeys);
  });
 }
 const bundleIds=new Set(oldBundles.map(file=>file.id));
 // An interrupted cleanup must leave the source of any remaining plaintext bundle available.
 next.sort((a,b)=>Number(bundleIds.has(b.oldId))-Number(bundleIds.has(a.oldId)));
 return {sources,bundles,originalsToTrash:next,deferred:false};
}

export async function forgetTrashed(account:string,files:RemoteFile[]){
 const ids=new Set(files.map(file=>file.id));
 const remaining=(await pendingCleanup(account)).filter(pair=>!ids.has(pair.oldId)&&!ids.has(pair.newId));
 await db.meta.put({key:pendingKey(account),value:remaining});
 await db.meta.bulkDelete(files.map(file=>checkpointKey(account,file.id)));
}

export async function cleanupOriginals(account:string,pairs:Pair[],progress:DriveProgress,signal?:AbortSignal){
 if(!pairs.length)return;
 progress.batch('Chuyển tệp truyện chưa mã hóa vào Thùng rác',pairs.length,'tệp');
 try{
  // Recheck all verified copies before removing any originals.
  progress.step('Đang kiểm tra các bản mã hóa…');
  const originals:RemoteFile[]=[];
  for(const pair of pairs){
   signal?.throwIfAborted();
   originals.push((await currentCopy(account,pair)).original);
  }
  for(const original of originals){
   signal?.throwIfAborted();
   progress.step('Đang chuyển vào Thùng rác…');
   if(!original.trashed){
    const response=await driveFetch(account,`${DRIVE}/files/${encodeURIComponent(original.id)}?fields=id,trashed`,{
     method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({trashed:true}),signal
    });
    const file=await response.json();
    if(file.id!==original.id||file.trashed!==true)throw Error('Drive chưa xác nhận đã chuyển bản cũ vào Thùng rác.');
   }
   await forgetTrashed(account,[original]);
   progress.complete();
  }
 }catch(e){
  if(!signal?.aborted)progress.complete(false);
  throw e;
 }
}
