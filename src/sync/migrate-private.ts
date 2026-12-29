import {DriveProgress,type FileProgress} from './progress';
import {db} from '../storage/db';
import {locked} from '../storage/locks';
import {DRIVE,driveFetch,getRemote,type RemoteFile} from './drive-client';
import {downloadPrivate,listKind,listPrivate,privateInfo,uploadPrivate} from './private-files';

type Pair={oldId:string;newId:string;hash:string;version?:string;copyVersion?:string;cipherHash?:string};
const checkpointKey=(account:string,id:string)=>'drive-verified:'+account+':'+id;
const pendingKey=(account:string)=>'drive-unprotected:'+account;
export async function pendingCleanup(account:string){
 return ((await db.meta.get(pendingKey(account)))?.value??[]) as Pair[];
}

async function verify(account:string,pair:Pair,signal?:AbortSignal,report?:FileProgress){
 report?.('Đang kiểm tra bản mã hóa…');
 const original=await getRemote(account,pair.oldId);
 const copy=await getRemote(account,pair.newId);
 if(!original||original.trashed||original.version!==pair.version||original.appProperties?.payloadHash!==pair.hash||
    (original.sha256Checksum&&original.sha256Checksum!==pair.hash)||!copy||copy.trashed)
  throw Error('Tệp Drive đã thay đổi. Hãy đồng bộ lại trước khi dọn bản cũ.');
 const info=await privateInfo(account,copy,true);
 const p=info.appProperties;
 if(!p?.cipherHash||p.legacyId!==pair.oldId||p.payloadHash!==pair.hash||
    p.documentId!==original.appProperties.documentId||p.toolReaderKind!==original.appProperties.toolReaderKind)
  throw Error('Bản mã hóa không khớp bản cũ.');
 await downloadPrivate(account,info,signal,report);
}

export async function migrateDocuments(account:string,folder:()=>Promise<string>,progress:DriveProgress,signal?:AbortSignal){
 const [sources,bundles,oldSources,oldBundles]=await Promise.all([
  listPrivate(account,'source'),listPrivate(account,'bundle'),listKind(account,'source'),listKind(account,'bundle')
 ]);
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
 function matchingCopy(old:RemoteFile){
  const copy=replacements.get(old.id);
  const p=copy?.appProperties,original=old.appProperties;
  if(p&&original&&p.payloadHash===original.payloadHash&&p.documentId===original.documentId&&
     p.toolReaderKind===original.toolReaderKind&&p.sourceHash===original.sourceHash)return copy;
 }
 function pairFor(old:RemoteFile,copy:RemoteFile):Pair{
  return {oldId:old.id,newId:copy.id,hash:old.appProperties!.payloadHash,version:old.version,
   copyVersion:copy.version,cipherHash:copy.appProperties!.cipherHash};
 }
 const next:Pair[]=[];
 const migrated=new Map<string,string>();
 let parent:string|undefined;
 async function protect(old:RemoteFile,kind:'source'|'bundle',copies:RemoteFile[]){
  signal?.throwIfAborted();
  const p=old.appProperties;
  if(!p?.documentId||!p.sourceHash||!p.payloadHash||p.toolReaderKind!==kind)
   throw Error('Không xác định được bản cũ của ToolReader. Đã giữ nguyên tệp.');
  let copy=matchingCopy(old);
  if(!copy){
   const properties:Record<string,string>={documentId:p.documentId,sourceHash:p.sourceHash,legacyId:old.id};
   if(kind==='bundle'){
    const source=migrated.get(p.sourceId);
    if(!source)throw Error('Bản cũ thiếu tệp nguồn. Chưa chuyển bản cũ vào Thùng rác.');
    properties.sourceId=source;
    properties.revisionId=p.revisionId;
   }
   const bytes=await downloadPrivate(account,old,signal,progress.step);
   parent??=await folder();
   copy=await uploadPrivate(account,bytes,old.name,kind,properties,parent,signal,progress.step);
   copies.push(copy);
  }
  migrated.set(old.id,copy.id);
  const pair=pairFor(old,copy);
  await verify(account,pair,signal,progress.step);
  await db.meta.put({key:checkpointKey(account,old.id),value:pair});
  next.push(pair);
 }
 // Sources first, then revisions from oldest to newest. Never modify the originals here.
 for(const file of sources)if(file.appProperties?.legacyId)migrated.set(file.appProperties.legacyId,file.id);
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
     (file.sha256Checksum?file.sha256Checksum===prior.hash:prior.version===file.version)&&
     (copy.sha256Checksum&&prior.cipherHash?copy.sha256Checksum===prior.cipherHash:
      !prior.copyVersion||prior.copyVersion===copy.version)&&
     (!prior.cipherHash||prior.cipherHash===copy.appProperties?.cipherHash)){
   migrated.set(file.id,copy.id);
   next.push(pairFor(file,copy));
   continue;
  }
  if(!copy)toEncrypt.add(id);
  if(!books.has(id))books.set(id,[]);
  books.get(id)!.push(file);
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
 return {sources,bundles};
}

export async function forgetTrashed(account:string,files:RemoteFile[]){
 const ids=new Set(files.map(file=>file.id));
 const remaining=(await pendingCleanup(account)).filter(pair=>!ids.has(pair.oldId)&&!ids.has(pair.newId));
 await db.meta.put({key:pendingKey(account),value:remaining});
 await db.meta.bulkDelete(files.map(file=>checkpointKey(account,file.id)));
}

export function cleanupOriginals(account:string,confirmed:Pair[]){
 return locked(`drive-library:${account}`,async()=>{
  // Re-read the keys and authenticate every byte before touching any original.
  const progress=new DriveProgress(account);
  try{
   progress.batch('Kiểm tra trước khi dọn bản cũ',confirmed.length,'tệp');
   for(const pair of confirmed){
    await verify(account,pair,undefined,progress.step);
    progress.complete();
   }
   progress.batch('Dọn bản cũ',confirmed.length,'tệp');
   for(const pair of confirmed){
    progress.step('Đang chuyển vào Thùng rác…');
    await driveFetch(account,`${DRIVE}/files/${encodeURIComponent(pair.oldId)}?fields=id,trashed`,{
     method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({trashed:true})
    });
    const remaining=(await pendingCleanup(account)).filter(item=>item.oldId!==pair.oldId);
    await db.meta.put({key:pendingKey(account),value:remaining});
    progress.complete();
   }
   progress.finish('Đã hoàn tất');
  }catch(e){
   progress.complete(false);
   progress.finish('Đã dừng do lỗi');
   throw e;
  }
 });
}
