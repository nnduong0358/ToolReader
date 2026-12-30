import {networkKind,watchNetworkChange,withDriveNetwork} from './network-policy';
import {storiesOnly} from './device-mode';
import {DriveProgress,currentProgress} from './progress';
import {liveQuery} from 'dexie';
import {currentAccount} from './auth';
import {syncJournal} from './journal';
import {db} from '../storage/db';
import {locked} from '../storage/locks';
import {discoverDocuments,folderFor,uploadDocument} from './document-sync';

export async function syncPersonal(){
 return (await db.meta.get('sync-personal'))?.value!==false;
}

export function syncLibrary(account:string,external?:AbortSignal,mode:'manual'|'background'='manual'){
 return locked(`drive-library:${account}`,()=>withDriveNetwork(mode,external,async({signal,allow})=>{
  function checkSession(){
   signal?.throwIfAborted();
   if(currentAccount()!==account)throw Error('Cần kết nối lại Google Drive.');
  }
  checkSession();
  const progress=new DriveProgress(account);
  progress.step('Đang kiểm tra thư viện trên Drive…');
  try{
   const onlyStories=await storiesOnly();
   const discovery=await discoverDocuments(account,progress,signal,()=>allow('transfer'),!onlyStories);
   const {issues,uploadedSources}=discovery;
   const docs=await db.documents.where('localState').equals('ready').toArray();
   const rows=await db.driveDocs.where('accountKey').equals(account).toArray();
   const remote=new Map(rows.map(row=>[row.documentId,row]));
   let folder:string|undefined;
   const pending=docs.filter(doc=>{
    const row=remote.get(doc.id);
    return doc.activeRevisionId&&!doc.pendingRevisionId&&row?.remoteState!=='removed'&&
     (!row||row.sourceHash===doc.sourceHash)&&
     !(row?.remoteState==='ready'&&row.localRevisionId===doc.activeRevisionId);
   });
   const canUpload=!pending.length||allow('transfer');
   if(canUpload)progress.batch('Mã hóa và tải truyện từ máy lên Drive',pending.length);
   for(const doc of canUpload?pending:[]){
    checkSession();
    progress.step('Đang chuẩn bị tải lên…');
    try{
     folder??=await folderFor(account);
     await uploadDocument(account,doc.id,folder,signal,progress.step,uploadedSources,onlyStories);
     progress.complete();
    }
    catch(e){
     checkSession();
     progress.complete(false);
     if(!folder)throw e;
     issues.push(`Tải truyện thất bại: ${e instanceof Error?e.message:String(e)}`);
    }
   }
   checkSession();
   progress.step(onlyStories?'Đang đồng bộ thông tin truyện…':'Đang đồng bộ dữ liệu đọc…');
   const syncedJournal=await syncJournal(account,await syncPersonal(),onlyStories,signal,allow);
   if(issues.length)throw Error(issues.slice(0,3).join(' · '));
   const complete=!discovery.deferred&&canUpload&&syncedJournal;
   await db.accounts.update(account,{...(complete?{lastSuccessAt:Date.now()}:{}),state:'ready',lastError:undefined});
   progress.finish(complete?'Đã hoàn tất':'Đang chờ Wi-Fi hoặc xác nhận truyền dữ liệu');
   return complete;
  }catch(e){
   progress.finish(signal?.aborted?'Đã dừng':'Đã dừng do lỗi');
   if(currentAccount()===account&&!signal?.aborted){
    await db.accounts.update(account,{state:'error',lastError:e instanceof Error?e.message:String(e)});
   }
   throw e;
  }
 }));
}

export function startForegroundSync(){
 let syncing=false,again=false;
 async function sync(){
  const account=currentAccount();
  if(!account||networkKind()==='offline'||document.visibilityState!=='visible')return;
  if(syncing){again=true;return;}
  syncing=true;
  try{await syncLibrary(account,undefined,'background');}
  catch{ /* Account errors are displayed on the Drive page. */ }
  finally{syncing=false;if(again){again=false;void sync();}}
 }
 let previous:string|undefined,debounce:number|undefined;
 const subscription=liveQuery(async()=>{
  const docs=await db.documents.toArray();
  return JSON.stringify(docs.filter(d=>d.localState==='ready'||d.shelf!==undefined||d.markedRead!==undefined)
   .map(d=>[d.id,d.activeRevisionId,d.shelf,d.markedRead]));
 }).subscribe(next=>{
  if(previous!==undefined&&previous!==next){
   clearTimeout(debounce);
   debounce=window.setTimeout(()=>void sync(),600);
  }
  previous=next;
 });
 const timer=window.setInterval(()=>{
  if(networkKind()==='wifi'&&!currentProgress(currentAccount())?.active)void sync();
 },60000);
 const unwatch=watchNetworkChange(sync);
 window.addEventListener('online',sync);
 document.addEventListener('visibilitychange',sync);
 return()=>{
  unwatch();subscription.unsubscribe();clearTimeout(debounce);window.clearInterval(timer);
  window.removeEventListener('online',sync);document.removeEventListener('visibilitychange',sync);
 };
}
