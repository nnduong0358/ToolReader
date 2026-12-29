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

export function syncLibrary(account:string,signal?:AbortSignal){
 return locked(`drive-library:${account}`,async()=>{
  function checkSession(){
   signal?.throwIfAborted();
   if(currentAccount()!==account)throw Error('Cần kết nối lại Google Drive.');
  }
  checkSession();
  const progress=new DriveProgress(account);
  progress.step('Đang kiểm tra thư viện trên Drive…');
  try{
   const {issues,uploadedSources}=await discoverDocuments(account,progress,signal);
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
   progress.batch('Mã hóa và tải truyện từ máy lên Drive',pending.length);
   for(const doc of pending){
    checkSession();
    progress.step('Đang chuẩn bị tải lên…');
    try{
     folder??=await folderFor(account);
     await uploadDocument(account,doc.id,folder,signal,progress.step,uploadedSources);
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
   progress.step('Đang đồng bộ dữ liệu đọc…');
   await syncJournal(account,await syncPersonal());
   if(issues.length)throw Error(issues.slice(0,3).join(' · '));
   await db.accounts.update(account,{lastSuccessAt:Date.now(),state:'ready',lastError:undefined});
   progress.finish('Đã hoàn tất');
  }catch(e){
   progress.finish(signal?.aborted?'Đã dừng':'Đã dừng do lỗi');
   if(currentAccount()===account&&!signal?.aborted){
    await db.accounts.update(account,{state:'error',lastError:e instanceof Error?e.message:String(e)});
   }
   throw e;
  }
 });
}

export function startForegroundSync(){
 let syncing=false,again=false;
 async function sync(){
  const account=currentAccount();
  if(!account||!navigator.onLine||document.visibilityState!=='visible')return;
  if(syncing){again=true;return;}
  syncing=true;
  try{await syncLibrary(account);}
  catch{ /* Account errors are displayed on the Drive page. */ }
  finally{syncing=false;if(again){again=false;void sync();}}
 }
 let previous:string|undefined,debounce:number|undefined;
 const subscription=liveQuery(async()=>{
  const docs=await db.documents.toArray();
  return JSON.stringify(docs.filter(d=>d.localState==='ready'||d.markedRead!==undefined)
   .map(d=>[d.id,d.activeRevisionId,d.markedRead]));
 }).subscribe(next=>{
  if(previous!==undefined&&previous!==next){
   clearTimeout(debounce);
   debounce=window.setTimeout(()=>void sync(),600);
  }
  previous=next;
 });
 const timer=window.setInterval(()=>{if(!currentProgress(currentAccount())?.active)void sync();},60000);
 window.addEventListener('online',sync);
 document.addEventListener('visibilitychange',sync);
 return()=>{
  subscription.unsubscribe();clearTimeout(debounce);window.clearInterval(timer);
  window.removeEventListener('online',sync);document.removeEventListener('visibilitychange',sync);
 };
}
