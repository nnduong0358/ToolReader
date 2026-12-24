import {db} from './db';
import {purgeUnreferenced} from './blob-store';
import type {ContentRevision} from '../content/revision';
import {locked} from './locks';

export async function createStage(ownerJobId:string){
 const stage={id:crypto.randomUUID(),ownerJobId,reservedBytes:0,writtenRefs:[] as string[],state:'writing' as const,leaseUntil:Date.now()+30*60*1000};await db.stages.put(stage);return stage;
}
export async function stageRef(stageId:string,hash:string){
 await db.transaction('rw',db.stages,db.refs,async()=>{
  const stage=await db.stages.get(stageId);if(!stage||stage.state!=='writing')throw new Error('Quá trình nhập đã ngừng');
  const writtenRefs=stage.writtenRefs.includes(hash)?stage.writtenRefs:[...stage.writtenRefs,hash];await db.stages.update(stage.id,{writtenRefs,leaseUntil:Date.now()+30*60*1000});await db.refs.put({hash,ownerType:'stage',ownerId:stageId,purpose:'import'});
 });
}
export async function publishRevision(stageId:string,revision:ContentRevision){
 return locked(`document:${revision.documentId}`,async()=>{await db.transaction('rw',[db.stages,db.refs,db.revisions,db.documents,db.jobs],async()=>{
  const stage=await db.stages.get(stageId);if(!stage||stage.state!=='writing')throw new Error('Stage không hợp lệ');
  const job=await db.jobs.get(stage.ownerJobId);if(!job||job.cancelRequested||job.state==='cancelled')throw Error('Tác vụ đã bị hủy.');
  const doc=await db.documents.get(revision.documentId);if(doc?.pendingRevisionId!==revision.id)throw new Error('Tác vụ đã được thay thế');
  await db.revisions.put({...revision,state:'ready'});for(const hash of stage.writtenRefs)await db.refs.put({hash,ownerType:'revision',ownerId:revision.id,purpose:'content'});
  await db.refs.where('[ownerType+ownerId]').equals(['stage',stageId]).delete();await db.documents.update(revision.documentId,{activeRevisionId:revision.id,pendingRevisionId:undefined,localState:'ready',error:undefined});await db.jobs.update(stage.ownerJobId,{state:'ready',progress:1,updatedAt:Date.now()});await db.stages.update(stageId,{state:'committed',commitId:revision.id});
 });});
}
export async function abandonStage(stageId:string,expiredBefore?:number){
 const hashes=await db.transaction('rw',db.stages,db.refs,async()=>{
  const stage=await db.stages.get(stageId);if(!stage||stage.state==='committed'||(expiredBefore!==undefined&&(stage.state!=='writing'||stage.leaseUntil>=expiredBefore)))return [] as string[];
  await db.stages.update(stageId,{state:'abandoned'});await db.refs.where('[ownerType+ownerId]').equals(['stage',stageId]).delete();return stage.writtenRefs;
 });
 for(const hash of hashes)await purgeUnreferenced(hash);
}
export async function discardImportJob(jobId:string,state:'cancelled'|'failed',error:string,expiredBefore?:number){
 const discarded=await db.transaction('rw',[db.jobs,db.documents,db.revisions,db.batches,db.pdfText,db.stages],async()=>{
  const job=await db.jobs.get(jobId);if(!job||['ready','failed','cancelled'].includes(job.state))return undefined;
  const stage=job.stageId?await db.stages.get(job.stageId):undefined;
  if(expiredBefore!==undefined&&(!stage||stage.state!=='writing'||stage.leaseUntil>=expiredBefore))return undefined;
  if(stage?.state==='committed')return undefined;
  await db.jobs.update(jobId,{state,error,cancelRequested:state==='cancelled',updatedAt:Date.now()});
  if(stage)await db.stages.update(stage.id,{state:'abandoned'});
  const doc=await db.documents.get(job.documentId);if(doc&&doc.pendingRevisionId===job.revisionId)await db.documents.update(doc.id,{pendingRevisionId:undefined,localState:doc.activeRevisionId?'ready':'error',error});
  if(job.revisionId){await db.batches.where('revisionId').equals(job.revisionId).delete();await db.pdfText.where('revisionId').equals(job.revisionId).delete();await db.revisions.delete(job.revisionId);}
  return job;
 });
 if(discarded?.stageId)await abandonStage(discarded.stageId);return !!discarded;
}
