import {db} from '../storage/db';import {abandonStage} from '../storage/staging';import {locked} from '../storage/locks';import {getBlob} from '../storage/blob-store';import {createPortableDocument,preparePortableDocument,restorePortableDocument} from '../content/portable-manifest';import {driveFetch,DRIVE,listFiles,property,generateId,getRemote,type RemoteFile} from './drive-client';
import {uploadPrivate,downloadPrivate,privateInfo,listPrivate} from './private-files';
import type {DriveProgress,FileProgress} from './progress';
import {migrateDocuments,forgetTrashed} from './migrate-private';
import {detectFormat} from '../content/adapters/registry';
export async function folderFor(account:string){return locked(`drive-folder:${account}`,async()=>{const folders=await listFiles(account,`trashed = false and mimeType = 'application/vnd.google-apps.folder' and ${property('toolReaderKind','folder')}`);if(folders[0])return folders[0].id;const id=await generateId(account);const response=await driveFetch(account,`${DRIVE}/files?fields=id`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,name:'ToolReader',mimeType:'application/vnd.google-apps.folder',appProperties:{toolReaderKind:'folder'}})});return (await response.json()).id as string;});}
export async function uploadDocument(account:string,documentId:string,parent:string,signal?:AbortSignal,report?:FileProgress,sources?:Map<string,string>){
 return locked(`drive-document:${account}:${documentId}`,async()=>{
  const doc=await db.documents.get(documentId);
  if(!doc?.activeRevisionId||doc.localState!=='ready')throw Error('Tài liệu chưa sẵn sàng.');
  const properties={documentId,sourceHash:doc.sourceHash};
  const sourceId=sources?.get(documentId+':'+doc.sourceHash)??(await uploadPrivate(account,
   await getBlob(doc.sourceHash),doc.originalFilename,'source',properties,parent,signal,report)).id;
  signal?.throwIfAborted();
  report?.('Đang đóng gói nội dung…');
  const bundle=await createPortableDocument(documentId,false,doc.activeRevisionId);
  const normalized=await uploadPrivate(account,bundle,`ToolReader-${documentId}-${doc.activeRevisionId}.zip`,'bundle',
   {...properties,sourceId,revisionId:doc.activeRevisionId,format:doc.format},parent,signal,report);
  await db.transaction('rw',db.driveDocs,db.documents,async()=>{
   await db.driveDocs.put({accountKey:account,...properties,remoteSourceId:sourceId,normalizedManifestId:normalized.id,
    localRevisionId:doc.activeRevisionId,assetIds:[],remoteState:'ready',lastVerifiedAt:Date.now()});
   await db.documents.update(documentId,{syncEnabled:true});
  });
 });
}

export async function downloadDocument(account:string,documentId:string,signal?:AbortSignal){
 return locked(`drive-document:${account}:${documentId}`,async()=>{
  const remote=await db.driveDocs.get([account,documentId]);
  if(remote?.remoteState!=='ready'||!remote.remoteSourceId||!remote.normalizedManifestId)
   throw Error('Không tìm thấy truyện trên Drive. Hãy kiểm tra tài khoản đã kết nối.');
  if((await db.documents.get(documentId))?.localState==='ready')return;
  const [sourceFile,bundleFile]=await Promise.all([getRemote(account,remote.remoteSourceId),getRemote(account,remote.normalizedManifestId)]);
  if(!sourceFile||sourceFile.trashed||!bundleFile||bundleFile.trashed||!bundleFile.appProperties?.payloadHash)
   throw Error('Tệp Drive đã thay đổi hoặc không còn quyền truy cập.');
  const source=await downloadPrivate(account,await privateInfo(account,sourceFile),signal);
  const bundle=await downloadPrivate(account,await privateInfo(account,bundleFile),signal);
  const prepared=await preparePortableDocument(bundle,source);
  if(prepared.manifest.document.id!==documentId||prepared.manifest.document.sourceHash!==remote.sourceHash){
   await abandonStage(prepared.stageId);
   throw Error('Bundle không khớp tài liệu.');
  }
  await restorePortableDocument(prepared,true);
  await db.driveDocs.update([account,documentId],{localRevisionId:prepared.manifest.revision.id,lastVerifiedAt:Date.now(),remoteState:'ready'});
 });
}

async function markRemoved(account:string,id:string){
 await db.transaction('rw',db.driveDocs,db.documents,async()=>{
  await db.driveDocs.update([account,id],{remoteState:'removed'});
  const other=await db.driveDocs.filter(r=>r.documentId===id&&r.remoteState==='ready').first();
  if(other)return;
  const doc=await db.documents.get(id);
  if(doc?.localState==='remote-only')await db.documents.delete(id);
  else if(doc)await db.documents.update(id,{syncEnabled:false});
 });
}

export async function discoverDocuments(account:string,progress:DriveProgress,signal?:AbortSignal){
 const {bundles,sources}=await migrateDocuments(account,()=>folderFor(account),progress,signal);
 progress.step('Đang cập nhật danh sách truyện…');
 const byId=new Map(sources.map(f=>[f.id,f]));
 const known=await db.driveDocs.where('accountKey').equals(account).toArray();
 const previous=new Map(known.map(row=>[row.documentId,row]));
 const newest=new Map<string,RemoteFile>();
 for(const file of bundles){
  const id=file.appProperties?.documentId;
  if(id&&(!newest.has(id)||String(file.modifiedTime)>String(newest.get(id)?.modifiedTime)))newest.set(id,file);
 }
 const uploadedSources=new Map<string,string>();
 const issues:string[]=[];
 for(const source of sources){
  const id=source.appProperties?.documentId;
  const p=source.appProperties;
  if(id&&p?.sourceHash&&p.sourceHash===p.payloadHash&&!source.trashed)
   uploadedSources.set(id+':'+p.sourceHash,source.id);
  if(id&&!newest.has(id)&&!previous.has(id)&&(await db.documents.get(id))?.localState!=='ready')
   issues.push(`${source.name}: chỉ có tệp gốc. Hãy kết nối lại trên máy đã nhập truyện để hoàn tất tải lên.`);
 }
 for(const [id,bundle] of newest){
  const p=bundle.appProperties!;
  const source=byId.get(p.sourceId);
  const existing=await db.documents.get(id);
  if(!source || source.trashed || !p.sourceHash || source.appProperties?.payloadHash!==p.sourceHash ||
     source.appProperties.documentId!==id || (existing&&existing.sourceHash!==p.sourceHash)){
   issues.push(`${source?.name??bundle.name}: thiếu tệp gốc hoặc dữ liệu không khớp.`);
   continue;
  }
  const prev=previous.get(id);
  if(prev?.remoteState==='removed'&&prev.normalizedManifestId===bundle.id){
   const check=await getRemote(account,bundle.id);
   if(!check||check.trashed)continue;
  }
  if(!existing){
   try{
    const format=detectFormat(source.name);
    await db.documents.add({id,sourceHash:p.sourceHash,format,originalFilename:source.name,
     displayName:source.name.replace(/\.[^.]+$/,''),bytes:Number(source.size),addedAt:Date.now(),lastOpenedAt:0,
     localState:'remote-only',syncEnabled:true,groupIds:[],globalDictionaryEnabled:true});
   }catch(e){issues.push(`${source.name}: ${String(e)}`);continue;}
  }else if(!existing.syncEnabled)await db.documents.update(id,{syncEnabled:true});
  if(prev?.remoteState==='ready'&&prev.normalizedManifestId===bundle.id&&prev.remoteSourceId===source.id&&prev.localRevisionId)continue;
  await db.driveDocs.put({accountKey:account,documentId:id,remoteSourceId:source.id,sourceHash:p.sourceHash,
   normalizedManifestId:bundle.id,localRevisionId:prev?.localRevisionId??existing?.activeRevisionId??p.revisionId,
   assetIds:[],remoteState:'ready',lastVerifiedAt:Date.now()});
 }
 for(const row of known){
  if(row.remoteState!=='ready'||newest.has(row.documentId)||!row.normalizedManifestId)continue;
  // An empty search alone doesn't prove deletion (indexing lag, changed permissions).
  const file=await getRemote(account,row.normalizedManifestId);
  if(file?.trashed)await markRemoved(account,row.documentId);
  else if(!file)issues.push('Không còn quyền truy cập một bản Drive. Kiểm tra tài khoản và Client ID.');
 }
 return {issues,uploadedSources};
}

export async function trashDriveDocument(account:string,id:string){
 return locked(`drive-library:${account}`,()=>locked(`drive-document:${account}:${id}`,async()=>{
  const row=await db.driveDocs.get([account,id]);
  if(row?.remoteState!=='ready')throw Error('Truyện này không còn trong danh sách Drive.');
  const files=await listFiles(account,`trashed = false and ${property('documentId',id)}`);
  files.push(...await listPrivate(account,'source'),...await listPrivate(account,'bundle'));
  const owned=files.filter(file=>{
   const p=file.appProperties;
   return p?.documentId===id&&p.sourceHash===row.sourceHash&&['source','bundle'].includes(p.toolReaderKind);
  });
  if(!owned.some(f=>f.id===row.normalizedManifestId))throw Error('Không tìm thấy gói truyện. Hãy làm mới thư viện Drive.');
  // Keep the current bundle until last so a partial trash operation can be retried.
  owned.sort((a,b)=>Number(a.id===row.normalizedManifestId)-Number(b.id===row.normalizedManifestId));
  for(const file of owned){
   await driveFetch(account,`${DRIVE}/files/${encodeURIComponent(file.id)}?fields=id,trashed`,{
    method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({trashed:true})
   });
  }
  await markRemoved(account,id);
  await forgetTrashed(account,owned);
 }));
}
