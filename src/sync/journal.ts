import {db,type SyncOperation} from '../storage/db';
import {captureLocalChanges,ingestOperations,materialize} from './mutations';
import {downloadPrivate,listKind,listPrivate,uploadPrivate} from './private-files';
import {locked} from '../storage/locks';

export async function syncJournal(account:string,personal:boolean){
 return locked(`sync-journal:${account}`,async()=>{
  await captureLocalChanges(account,personal);
  // Older journals are already in appDataFolder. Continue to read them for compatibility.
  const files=[...await listKind(account,'ops','appDataFolder'),...await listPrivate(account,'ops')];
  for(const file of files){
   const expected=file.appProperties?.payloadHash;
   if(!expected)continue;
   const cacheKey=`journal:${account}:${file.id}:${expected}`;
   if(await db.meta.get(cacheKey))continue;
   const blob=await downloadPrivate(account,file);
   const envelope=JSON.parse(await blob.text());
   if(envelope.schemaVersion!==1||!Array.isArray(envelope.operations)||envelope.operations.length>100000)
    throw Error('Nhật ký Drive không hợp lệ.');
   await ingestOperations(account,envelope.operations as SyncOperation[]);
   await db.meta.put({key:cacheKey,value:true});
  }
  const pending=(await db.ops.where('accountKey').equals(account).toArray()).filter(o=>o.state==='pending');
  if(pending.length){
   const blob=new Blob([JSON.stringify({schemaVersion:1,operations:pending.map(o=>({...o,state:'received'}))})]);
   const uploaded=await uploadPrivate(account,blob,'ops.json','ops',{},'appDataFolder');
   await db.transaction('rw',db.ops,db.meta,async()=>{
    await db.meta.put({key:'journal:'+account+':'+uploaded.id+':'+uploaded.appProperties!.payloadHash,value:true});
    for(const op of pending)await db.ops.update(op.opId,{state:'sent'});
   });
  }
  await captureLocalChanges(account,personal);
  await materialize(account,personal);
 });
}
