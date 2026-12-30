import {db,type SyncOperation} from '../storage/db';
import {captureLocalChanges,ingestOperations,materialize} from './mutations';
import {downloadPrivate,listKind,listPrivate,privateInfo,uploadPrivate} from './private-files';
import {DRIVE,driveFetch,getRemote,type RemoteFile} from './drive-client';
import {isStoryEntity} from './device-mode';
import {locked} from '../storage/locks';

function journalKey(account:string,file:RemoteFile){
 return `journal:${account}:${file.id}:${file.appProperties?.payloadHash}`;
}

async function ingestJournal(account:string,blob:Blob){
 const envelope=JSON.parse(await blob.text());
 if(envelope.schemaVersion!==1||!Array.isArray(envelope.operations)||envelope.operations.length>100000)
  throw Error('Nhật ký Drive không hợp lệ.');
 await ingestOperations(account,envelope.operations as SyncOperation[]);
}

async function replaceLegacyJournal(account:string,old:RemoteFile,copies:RemoteFile[],signal?:AbortSignal){
 signal?.throwIfAborted();
 const hash=old.appProperties?.payloadHash;
 const existing=copies.find(copy=>copy.appProperties?.legacyId===old.id&&copy.appProperties?.payloadHash===hash);
 const original=await downloadPrivate(account,old,signal);
 await ingestJournal(account,original);
 const copy=existing??await uploadPrivate(account,original,'ops.json','ops',{legacyId:old.id},'appDataFolder',signal);
 const rawCopy=await getRemote(account,copy.id);
 if(!rawCopy||rawCopy.trashed||rawCopy.appProperties?.toolReaderKind!=='vault-ops')
  throw Error('Không tìm thấy nhật ký đã mã hóa trên Drive.');
 const verified=await privateInfo(account,rawCopy,true);
 if(verified.appProperties?.legacyId!==old.id||verified.appProperties.payloadHash!==hash)
  throw Error('Nhật ký đã mã hóa không khớp bản cũ.');
 await downloadPrivate(account,verified,signal);
 await db.meta.put({key:journalKey(account,verified),value:true});

 const current=await getRemote(account,old.id);
 if(!current)return;
 if(current.appProperties?.toolReaderKind!=='ops'||current.appProperties.payloadHash!==hash||
    (current.sha256Checksum&&current.sha256Checksum!==hash)||
    (current.version??current.modifiedTime)!==(old.version??old.modifiedTime))
  throw Error('Nhật ký cũ đã thay đổi. Hãy đồng bộ lại trước khi dọn bản cũ.');
 signal?.throwIfAborted();
 // Drive does not support moving appDataFolder files to Trash.
 await driveFetch(account,`${DRIVE}/files/${encodeURIComponent(old.id)}`,{method:'DELETE',signal},[404]);
}

export async function syncJournal(
 account:string,personal:boolean,onlyStories:boolean,signal:AbortSignal,
 allow:(kind:'transfer'|'journal-read')=>boolean,
){
 return locked(`sync-journal:${account}`,async()=>{
  signal.throwIfAborted();
  await captureLocalChanges(account,personal,onlyStories);
  const pending=await db.ops.where('state').equals('pending')
   .filter(op=>op.accountKey===account&&(!onlyStories||isStoryEntity(op.entityKey))).toArray();
  const [legacy,files]=await Promise.all([listKind(account,'ops','appDataFolder'),listPrivate(account,'ops')]);
  const readable=onlyStories?[...files,...legacy]:files;
  const keys=readable.map(file=>journalKey(account,file));
  const cached=await db.meta.bulkGet(keys);
  const unread=readable.filter((_,index)=>!cached[index]);
  const oldJournals=onlyStories?[]:legacy;
  const uploadNeeded=!!(oldJournals.length||pending.length);
  const allowed=uploadNeeded?allow('transfer'):!unread.length||allow('journal-read');

  if(allowed){
   for(const file of oldJournals)await replaceLegacyJournal(account,file,files,signal);
   for(const file of unread){
    signal.throwIfAborted();
    const cacheKey=journalKey(account,file);
    if(await db.meta.get(cacheKey))continue;
    await ingestJournal(account,await downloadPrivate(account,file,signal));
    await db.meta.put({key:cacheKey,value:true});
   }
   if(pending.length){
    const blob=new Blob([JSON.stringify({schemaVersion:1,operations:pending.map(op=>({...op,state:'received'}))})]);
    const uploaded=await uploadPrivate(account,blob,'ops.json','ops',{},'appDataFolder',signal);
    await db.transaction('rw',db.ops,db.meta,async()=>{
     await db.meta.put({key:journalKey(account,uploaded),value:true});
     for(const op of pending)await db.ops.update(op.opId,{state:'sent'});
    });
   }
  }
  await captureLocalChanges(account,personal,onlyStories);
  await materialize(account,personal,onlyStories);
  return allowed;
 });
}
