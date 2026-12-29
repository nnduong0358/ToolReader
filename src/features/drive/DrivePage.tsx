import {useEffect,useState} from 'preact/hooks';
import {GOOGLE_CLIENT_ID} from '../../app/env';
import {navigate} from '../../app/routes';
import {db,type SyncAccount,type DriveDocument,type Transfer} from '../../storage/db';
import {useLive} from '../../storage/use-live';
import {connectDrive,currentAccount,disconnectDrive} from '../../sync/auth';
import {savedClientId} from '../../sync/client-id';
import {downloadDocument,trashDriveDocument} from '../../sync/document-sync';
import {syncLibrary,syncPersonal} from '../../sync/foreground-sync';
import {listConflicts,resolveConflict} from '../../sync/mutations';
import {pendingCleanup,cleanupOriginals} from '../../sync/migrate-private';
import {useSyncExternalStore} from 'preact/compat';
import {watchProgress,currentProgress} from '../../sync/progress';
import {ProgressPanel} from './ProgressPanel';
import {DriveSetupHelp} from './DriveSetupHelp';

export function DrivePage(){
 const [clientId,setClientId]=useState(savedClientId);
 const [editing,setEditing]=useState(!clientId);
 const [account,setAccount]=useState(currentAccount());
 const [message,setMessage]=useState('');
 const [error,setError]=useState('');
 const [task,setTask]=useState<{controller:AbortController;cancellable:boolean}>();
 const progress=useSyncExternalStore(watchProgress,()=>currentProgress(account));
 const busy=!!task||!!progress?.active;
 const personal=useLive(syncPersonal,[],true);
 const docs=useLive(()=>db.documents.toArray(),[],[]);
 const accountInfo=useLive<SyncAccount|undefined>(()=>account?db.accounts.get(account):Promise.resolve(undefined),[account],undefined);
 const remote=useLive<DriveDocument[]>(()=>account?db.driveDocs.where('accountKey').equals(account).filter(r=>r.remoteState==='ready').toArray():Promise.resolve([]),[account],[]);
 const cleanup=useLive(async()=>account?{account,files:await pendingCleanup(account)}:undefined,[account],undefined);
 const transfers=useLive<Transfer[]>(()=>account?db.transfers.where('accountKey').equals(account).toArray():Promise.resolve([]),[account],[]);
 const conflicts=useLive(()=>account?listConflicts(account):Promise.resolve([]),[account],[]);
 useEffect(()=>{
  const restored=()=>setAccount(currentAccount());
  restored();
  window.addEventListener('toolreader-drive-connected',restored);
  const expired=()=>{setAccount(undefined);setMessage('');setError('Phiên Google đã hết hạn. Hãy kết nối lại để tiếp tục đồng bộ.');};
  window.addEventListener('toolreader-drive-expired',expired);
  return()=>{window.removeEventListener('toolreader-drive-connected',restored);window.removeEventListener('toolreader-drive-expired',expired);};
 },[]);
 async function run(action:(signal:AbortSignal)=>Promise<unknown>,success:string,cancellable=true){
  setError('');setMessage('');
  const controller=new AbortController();setTask({controller,cancellable});
  try{await action(controller.signal);setMessage(success);}
  catch(e){setError(controller.signal.aborted?'Đã dừng đồng bộ.':e instanceof Error?e.message:String(e));if(!currentAccount())setAccount(undefined);}
  finally{setTask(undefined);}
 }
 const success='Đã đồng bộ thư viện và dữ liệu đọc.';
 async function connect(signal:AbortSignal){
  const key=await connectDrive(clientId);
  setAccount(key);setEditing(false);
  await syncLibrary(key,signal);
  const id=new URLSearchParams(location.search).get('open');
  if(id&&location.pathname==='/drive'){
   await downloadDocument(key,id,signal);
   if(location.pathname==='/drive')navigate('/read/'+encodeURIComponent(id),true);
  }
 }
 const issue=error||(!busy&&accountInfo?.accountKey===account?accountInfo?.lastError:'');
 return <div class="stack">
  <header class="page-header">
   <div><h1>Google Drive</h1><p class="muted">Tự động đồng bộ toàn bộ thư viện</p></div>
   {account&&<button disabled={busy} onClick={()=>void disconnectDrive().then(()=>{setAccount(undefined);setMessage('');setError('');})}>Ngắt kết nối</button>}
  </header>
  {progress&&(progress.total>0||(task&&progress.active))&&<ProgressPanel status={progress}/>}
  {task&&<div class="row">
   {!progress?.active&&<p role="status" class="notice">{!account?'Đang kết nối Google…':'Đang thực hiện…'}</p>}
   {account&&task.cancellable&&<button disabled={task.controller.signal.aborted} onClick={()=>task.controller.abort()}>Dừng tác vụ</button>}
  </div>}
  {issue?<p role="alert" class="notice error">{issue}</p>:!busy&&message&&<p role="status" class="notice">{message}</p>}
  <section class="card stack">
   <p>Khi kết nối, ToolReader tự tải tất cả truyện trên máy và truyện mới lên tài khoản đã chọn. Truyện trên Drive sẽ xuất hiện trong thư viện và được tải về khi bạn mở.</p>
   {!account?<>
    {!GOOGLE_CLIENT_ID&&(editing?<label class="field">OAuth Client ID công khai
     <input aria-label="OAuth Client ID" value={clientId} onInput={e=>setClientId(e.currentTarget.value)} placeholder="…apps.googleusercontent.com"/>
     <small>Trình duyệt sẽ nhớ Client ID sau khi kết nối thành công.</small>
    </label>:<div class="row"><span class="muted">Đã lưu Client ID trên trình duyệt này.</span>
     <button onClick={()=>setEditing(true)}>Đổi Client ID</button></div>)}
    <button class="primary" disabled={busy||!clientId.trim()} onClick={()=>void run(connect,success)}>Kết nối Google Drive</button>
    {!GOOGLE_CLIENT_ID&&editing&&<DriveSetupHelp/>}
   </>:<>
    <strong>{accountInfo?.emailLabel??account}</strong>
    <p class="muted">Tên và nội dung truyện được mã hóa trước khi tải lên. Khóa nằm trong dữ liệu ứng dụng ẩn trên Drive. Không xóa dữ liệu ứng dụng này nếu còn cần đọc truyện.</p>
    <label class="row"><input type="checkbox" checked={personal} disabled={busy} onChange={e=>{
     const value=e.currentTarget.checked;
     void run(async signal=>{await db.meta.put({key:'sync-personal',value});await syncLibrary(account,signal);},success);
    }}/>Đồng bộ cài đặt, nhóm và từ điển chung</label>
    <div class="row">
     <button class="primary" disabled={busy} onClick={()=>void run(signal=>syncLibrary(account,signal),success)}>Đồng bộ ngay</button>
     {accountInfo?.lastSuccessAt&&<small>Lần đồng bộ gần nhất: {new Date(accountInfo.lastSuccessAt).toLocaleString('vi')}</small>}
    </div>
   </>}
  </section>
  {account&&<>
   {cleanup?.account===account&&cleanup.files.length>0&&<section class="card stack">
    <h2>Bản cũ chưa mã hóa</h2>
    <p>Đã kiểm tra bản mã hóa của {cleanup.files.length} tệp. Tệp cũ vẫn hiển thị trên Drive cho đến khi bạn chuyển chúng vào Thùng rác.</p>
    <button class="danger" disabled={busy} onClick={()=>{
     if(confirm(`Kiểm tra lại và chuyển ${cleanup.files.length} tệp cũ chưa mã hóa vào Thùng rác Drive? Tên cũ vẫn có thể hiện trong Thùng rác.`))
      void run(()=>cleanupOriginals(account,cleanup.files),'Đã chuyển các tệp cũ vào Thùng rác Drive.',false);
    }}>Chuyển bản cũ vào Thùng rác</button>
   </section>}
   <section class="card stack"><h2>Thư viện trên Drive</h2>
    {!remote.length&&!busy&&<p class="muted">Chưa tìm thấy truyện. Hãy kiểm tra tài khoản Google và Client ID đã dùng khi tải lên.</p>}
    {remote.map(r=>{
     const doc=docs.find(item=>item.id===r.documentId);
     const name=doc?.displayName??r.documentId;
     return <div key={r.documentId} class="row">
      <strong style={{flex:1,overflowWrap:'anywhere'}}>{name}</strong>
      <span class="muted">{doc?.localState==='ready'?'Đã có bản cục bộ':'Chỉ trên Drive'}</span>
      {doc?.localState!=='ready'&&<button disabled={busy} onClick={()=>void run(signal=>downloadDocument(account,r.documentId,signal),'Đã tải về, có thể đọc offline.')}>Tải về</button>}
      <button class="danger" disabled={busy} onClick={()=>{
       if(confirm(`Chuyển tệp gốc và các bản đóng gói của “${name}” vào Thùng rác Google Drive? Bản đã tải về máy và lịch sử đồng bộ sẽ được giữ lại. Truyện này sẽ không tự tải lên lại.`))
        void run(()=>trashDriveDocument(account,r.documentId),'Đã chuyển truyện vào Thùng rác Drive.',false);
      }}>Xóa trên Drive</button>
     </div>;
    })}
   </section>
   {conflicts.length>0&&<section class="card stack"><h2>Xung đột đồng bộ</h2>
    {conflicts.map(c=><div class="stack"><p>{c.key}</p>{c.heads.map(head=><div class="row">
     <pre style={{maxWidth:'100%',whiteSpace:'pre-wrap',overflowWrap:'anywhere',flex:1}}>{JSON.stringify(head.value)}</pre>
     <button disabled={busy} onClick={()=>void run(async signal=>{await resolveConflict(account,c.key,head,personal);await syncLibrary(account,signal);},'Đã giải quyết xung đột.')}>Dùng bản này</button>
    </div>)}</div>)}
   </section>}
   {transfers.length>0&&<section class="card stack"><h2>Truyền tệp</h2>
    {transfers.slice(-10).map(t=><div key={t.id}>
     <small>{t.direction==='upload'?'Tải lên':'Tải về'} · {t.error||t.state} · {Math.round(100*(t.offset/Math.max(1,t.expectedBytes)))}%</small>
     <div class="progress-track"><span style={{width:`${100*t.offset/Math.max(1,t.expectedBytes)}%`}}/></div>
    </div>)}
   </section>}
  </>}
 </div>;
}
