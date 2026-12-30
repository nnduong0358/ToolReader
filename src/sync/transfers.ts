import {db,type Transfer} from '../storage/db';import {locked} from '../storage/locks';import {hashBlob} from '../storage/blob-store';import {DRIVE,UPLOAD,driveFetch,generateId,getRemote,DriveError,type RemoteFile,listFiles,property} from './drive-client';
const CHUNK=4*1024*1024;
export async function downloadVerified(account:string,id:string,hash:string,expectedBytes?:number,signal?:AbortSignal,report?:(offset:number)=>void){
 const key=`download:${account}:${id}:${hash}`;
 return locked(key,async()=>{
  const old=await db.transfers.get(key);const remote=await getRemote(account,id,signal);const size=expectedBytes??Number(remote?.size);
  if(!remote||remote.trashed||!Number.isSafeInteger(size)||size<0||Number(remote.size)!==size||(remote.sha256Checksum&&remote.sha256Checksum!==hash)){
   await db.transferChunks.where('transferId').equals(key).delete();if(old)await db.transfers.update(key,{offset:0,state:'error',error:'Tệp Drive đã thay đổi hoặc không còn quyền truy cập.'});throw Error('Tệp Drive đã thay đổi hoặc không còn quyền truy cập.');
  }
  const remoteRevision=remote.version??remote.modifiedTime??remote.sha256Checksum??hash;
  const clear=()=>db.transferChunks.where('transferId').equals(key).delete();
  if(!old||old.remoteRevision!==remoteRevision||old.expectedBytes!==size)await clear();
  let chunks=await db.transferChunks.where('transferId').equals(key).sortBy('offset');let offset=0;
  for(const chunk of chunks){if(chunk.offset!==offset||chunk.bytes.size<1||offset+chunk.bytes.size>size){offset=-1;break;}offset+=chunk.bytes.size;}
  if(offset<0){await clear();chunks=[];offset=0;}
  const record:Transfer={id:key,accountKey:account,direction:'download',payloadHash:hash,expectedBytes:size,remoteId:id,remoteRevision,offset,state:'transferring'};await db.transfers.put(record);
  report?.(offset);
  async function finish(blob:Blob){
   if(signal?.aborted)throw new DOMException('Đã hủy tải xuống.','AbortError');
   if(blob.size!==size||await hashBlob(blob)!==hash){await clear();await db.transfers.update(key,{offset:0});throw Error('Tệp tải về không khớp hash hoặc dung lượng.');}
   if(signal?.aborted)throw new DOMException('Đã hủy tải xuống.','AbortError');
   await db.transaction('rw',db.transferChunks,db.transfers,async()=>{await clear();await db.transfers.update(key,{offset:size,state:'complete',error:undefined});});report?.(size);return blob;
  }
  try{
   while(offset<size){
    if(signal?.aborted)throw new DOMException('Đã hủy tải xuống.','AbortError');
    const end=Math.min(size,offset+CHUNK);const response=await driveFetch(account,`${DRIVE}/files/${encodeURIComponent(id)}?alt=media`,{headers:{Range:`bytes=${offset}-${end-1}`},signal});const blob=await response.blob();
    // Some proxies return the entire object instead of a range. The full
    // object is still safe to use after verifying its exact bytes.
    if(response.status===200)return await finish(blob);
    const range=/^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get('Content-Range')??'');
    const validRange=range?Number(range[1])===offset&&Number(range[2])+1===offset+blob.size&&Number(range[3])===size&&Number(range[2])<end:blob.size===end-offset;
    if(response.status!==206||!validRange||blob.size<1)throw Error('Drive trả về khoảng byte không hợp lệ.');
    const chunk={transferId:key,offset,bytes:blob};offset+=blob.size;
    await db.transaction('rw',db.transferChunks,db.transfers,async()=>{await db.transferChunks.put(chunk);await db.transfers.update(key,{offset});});chunks.push(chunk);report?.(offset);
   }
   return await finish(new Blob(chunks.map(chunk=>chunk.bytes),{type:remote.mimeType??'application/octet-stream'}));
  }catch(error){await db.transfers.update(key,{state:signal?.aborted?'cancelled':error instanceof DriveError&&error.status===401?'needs-auth':'error',error:error instanceof Error?error.message:String(error)});throw error;}
 });
}
async function verifyRemote(account:string,id:string,hash:string,size:number,signal?:AbortSignal,known?:RemoteFile){const file=known??await getRemote(account,id,signal);if(!file||file.trashed||Number(file.size)!==size||file.appProperties?.payloadHash!==hash)throw Error('Tệp Drive không khớp manifest.');if(file.sha256Checksum&&file.sha256Checksum!==hash)throw Error('Checksum Drive không khớp.');if(!file.sha256Checksum)await downloadVerified(account,id,hash,size,signal);return file;}
export async function uploadVerified(account:string,blob:Blob,name:string,kind:string,properties:Record<string,string>,parent:string,signal?:AbortSignal,report?:(offset:number)=>void):Promise<RemoteFile>{
 const hash=await hashBlob(blob);const space=parent==='appDataFolder'?'appDataFolder':'drive';const key=`${account}:${kind}:${properties.documentId??''}:${hash}`;
 const candidates=await listFiles(account,`trashed = false and ${property('toolReaderKind',kind)} and ${property('payloadHash',hash)}${properties.documentId?' and '+property('documentId',properties.documentId):''}`,space);for(const file of candidates){try{return await verifyRemote(account,file.id,hash,blob.size,signal);}catch{signal?.throwIfAborted();/* existing corrupt or changed file */}}
 signal?.throwIfAborted();
 let record=await db.transfers.get(key);const remoteId=record?.remoteId??await generateId(account,space);record={id:key,accountKey:account,direction:'upload',payloadHash:hash,expectedBytes:blob.size,remoteId,offset:record?.offset??0,sessionUri:record?.sessionUri,state:'transferring'};await db.transfers.put(record);
 try{
  const prior=await getRemote(account,remoteId,signal);if(prior?.trashed)throw Error('Tệp đã ở trong Thùng rác Drive.');if(prior){const verified=await verifyRemote(account,remoteId,hash,blob.size,signal,prior);await db.transfers.update(key,{state:'complete',offset:blob.size,sessionUri:undefined});return verified;}
  for(let attempt=0;attempt<3;attempt++){
   let session:string|undefined=record.sessionUri;let offset:number=record.offset;
   if(session){const probe=await driveFetch(account,session,{method:'PUT',headers:{'Content-Range':`bytes */${blob.size}`},signal},[308,404]);if(probe.status===404){session=undefined;offset=0;}else if(probe.ok){const verified=await verifyRemote(account,remoteId,hash,blob.size,signal);await db.transfers.update(key,{state:'complete',offset:blob.size,sessionUri:undefined});return verified;}else offset=Number(probe.headers.get('Range')?.split('-')[1]??-1)+1;}
   if(!session){const response=await driveFetch(account,`${UPLOAD}/files?uploadType=resumable&fields=id`,{method:'POST',headers:{'Content-Type':'application/json','X-Upload-Content-Type':blob.type||'application/octet-stream','X-Upload-Content-Length':String(blob.size)},body:JSON.stringify({id:remoteId,name,parents:[parent],appProperties:{toolReaderKind:kind,payloadHash:hash,schemaVersion:'1',...properties}}),signal},[409]);if(response.status===409){const verified=await verifyRemote(account,remoteId,hash,blob.size,signal);await db.transfers.update(key,{state:'complete',offset:blob.size,sessionUri:undefined});return verified;}session=response.headers.get('Location')??undefined;if(!session)throw Error('Drive không trả URL tải lên.');if(!session.startsWith('https://www.googleapis.com/')&&!session.startsWith('https://googleapis.com/'))throw Error('URL phiên tải lên không hợp lệ.');offset=0;}
   record={...record,sessionUri:session,offset};await db.transfers.put(record);
   report?.(offset);
   while(offset<blob.size){const end=Math.min(offset+CHUNK,blob.size);const response=await driveFetch(account,session,{method:'PUT',headers:{'Content-Range':`bytes ${offset}-${end-1}/${blob.size}`,'Content-Type':blob.type||'application/octet-stream'},body:blob.slice(offset,end),signal},[308,404]);if(response.status===404){record.sessionUri=undefined;record.offset=0;await db.transfers.put(record);break;}if(response.status===308){const next=Number(response.headers.get('Range')?.split('-')[1]??-1)+1;if(next<=offset)throw Error('Drive chưa xác nhận tiến độ tải lên.');offset=next;report?.(offset);record.offset=offset;await db.transfers.update(key,{offset});}else{report?.(blob.size);const verified=await verifyRemote(account,remoteId,hash,blob.size,signal);await db.transfers.update(key,{offset:blob.size,state:'complete',sessionUri:undefined});return verified;}}
  }
  throw Error('Phiên tải lên hết hạn. Hãy thử lại.');
 }catch(error){await db.transfers.update(key,{state:error instanceof DriveError&&error.status===401?'needs-auth':'error',error:String(error instanceof Error?error.message:error)});throw error;}
}
