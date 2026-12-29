import {useEffect,useState} from 'preact/hooks';import {db} from '../../storage/db';import {useLive} from '../../storage/use-live';import {navigate} from '../../app/routes';import {ImportPanel} from './ImportPanel';import {LibraryFilters,type Filters} from './LibraryFilters';import {filterDocuments} from './library-query';import {LibraryGroups} from './LibraryGroups';import {assignGroup} from '../../storage/groups-repository';import {removeDocument} from '../../storage/library-removal';import {removeRecent} from '../../storage/recent-repository';import type {DocumentRecord} from '../../storage/document-model';import {prepareWriter,writerReady} from '../../pwa/offline-readiness';
export function LibraryPage(){
 const docs=useLive(()=>db.documents.toArray(),[],[]),states=useLive(()=>db.reading.toArray(),[],[]),groups=useLive(()=>db.groups.filter(g=>!g.deleted).toArray(),[],[]),recent=useLive(()=>db.recent.filter(r=>!r.removed).toArray(),[],[]),usage=useLive(async()=> (await db.blobs.toArray()).reduce((n,b)=>n+b.byteLength,0),[],0);
 const [filters,setFilters]=useState<Filters>({query:'',group:'all',format:'all',status:'all',sort:'recent'});const [manage,setManage]=useState(false);const [edit,setEdit]=useState<DocumentRecord>();const [name,setName]=useState('');const [error,setError]=useState('');const [wordReady,setWordReady]=useState(false);const [download,setDownload]=useState<number>();
 const [readShelf,setReadShelf]=useState(false);
 const readCount=docs.filter(doc=>doc.markedRead).length;
 const shelf=docs.filter(doc=>!!doc.markedRead===readShelf);
 const visible=filterDocuments(shelf,states,filters);
 const activeIds=new Set(shelf.map(doc=>doc.id));
 const recentBooks=readShelf?[]:recent.filter(item=>activeIds.has(item.documentId));
 async function toggleRead(doc:DocumentRecord){
  setError('');
  try{await db.documents.update(doc.id,{markedRead:!doc.markedRead});}
  catch(e){setError(e instanceof Error?e.message:String(e));}
 }
 const progress=new Map(states.map(s=>[s.documentId,s.progressRatio]));
 useEffect(()=>{void writerReady().then(setWordReady).catch(()=>{});},[]);
 const selected=edit?docs.find(d=>d.id===edit.id):undefined;
 const [opening,setOpening]=useState<string>();
 async function open(doc:DocumentRecord){
  if(opening)return;
  if(doc.localState==='remote-only'){
   if(!doc.syncEnabled){setError('Truyện cần tệp nguồn. Chọn Thêm truyện và chọn lại tệp gốc.');return;}
   if(!navigator.onLine){setError('Cần có mạng để tải truyện từ Drive lần đầu.');return;}
   setOpening(doc.displayName);setError('');
   try{
    const {currentAccount}=await import('../../sync/auth');
    const account=currentAccount();
    if(!account){navigate('/drive?open='+encodeURIComponent(doc.id));return;}
    const {downloadDocument}=await import('../../sync/document-sync');
    await downloadDocument(account,doc.id);
   }catch(e){setError(e instanceof Error?e.message:String(e));return;}
   finally{setOpening(undefined);}
   if(location.pathname!=='/')return;
  }
  navigate('/read/'+encodeURIComponent(doc.id));
 }
 return <><header class="page-header"><div><h1>Thư viện</h1><p class="muted">{docs.length===0?'Thêm file truyện để bắt đầu đọc.':`${docs.length} truyện · ${(usage/1048576).toFixed(1)} MiB trên thiết bị`}</p></div>{docs.length>0&&<ImportPanel compact/>}</header><div class="row" style={{marginBottom:'16px'}}><button onClick={()=>setManage(true)}>Nhóm truyện</button>{wordReady?<span class="muted">Word cũ đã sẵn sàng offline</span>:<button disabled={download!==undefined} onClick={()=>{setDownload(0);void prepareWriter(setDownload).then(()=>setWordReady(true)).catch(e=>setError(String(e))).finally(()=>setDownload(undefined));}}>{download!==undefined?`Đang tải ${Math.round(download*100)}%`:'Chuẩn bị DOC offline'}</button>}</div>{opening&&<p role="status" class="notice">Đang tải “{opening}” từ Drive…</p>}{error&&<p role="alert" class="notice error">{error}</p>}{docs.length===0?<ImportPanel/>:<>
 <div class="row library-shelves" role="group" aria-label="Danh sách truyện">
  <button class={!readShelf?'primary':''} aria-pressed={!readShelf} onClick={()=>setReadShelf(false)}>Danh sách chính ({docs.length-readCount})</button>
  <button class={readShelf?'primary':''} aria-pressed={readShelf} onClick={()=>setReadShelf(true)}>Đã đọc ({readCount})</button>
 </div>
 <LibraryFilters value={filters} groups={groups} formats={[...new Set(docs.map(d=>d.format))]} onChange={setFilters}/>{recentBooks.length>0&&!filters.query&&<section class="section"><h2 class="section-title">Đọc gần đây</h2><div class="row recent-list">{recentBooks.sort((a,b)=>b.lastOpenedAt-a.lastOpenedAt).slice(0,5).map(r=>{const d=docs.find(doc=>doc.id===r.documentId);return d?<div class="recent-item"><button onClick={()=>open(d)}>{d.displayName}</button><button aria-label={`Gỡ lịch sử ${d.displayName}`} onClick={()=>void removeRecent(d.id)}>×</button></div>:null;})}</div></section>}<section class="section"><h2 class="section-title">{readShelf?'Truyện đã đọc':'Danh sách chính'}</h2><div class="library-grid">{visible.map(doc=><article class="book-card" key={doc.id}><button class="book-open" onClick={()=>open(doc)}><div class="book-cover" aria-hidden="true">{doc.displayName.slice(0,1).toUpperCase()}</div><span class="status-pill">{doc.format.toUpperCase()} · {doc.localState==='ready'?'Sẵn sàng offline':doc.localState==='importing'?'Đang nhập':doc.localState==='remote-only'?(doc.syncEnabled?'Trên Drive':'Thiếu file nguồn'):'Lỗi nhập'}</span><h3>{doc.displayName}</h3><div class="progress-track"><span style={{width:`${(progress.get(doc.id)??0)*100}%`}}/></div><p class="muted">{Math.round((progress.get(doc.id)??0)*100)}% · {progress.get(doc.id)?'Đọc tiếp':'Bắt đầu đọc'}</p></button>
 <button class="book-read-toggle" onClick={()=>void toggleRead(doc)}>
  {doc.markedRead?'Đưa về danh sách chính':'Đánh dấu đã đọc'}
 </button>
 <button class="book-settings" aria-label={`Quản lý ${doc.displayName}`} onClick={()=>{setEdit(doc);setName(doc.displayName);}}>⋯</button></article>)}</div>{visible.length===0&&<p class="empty-state muted">{shelf.length?'Không tìm thấy truyện phù hợp.':readShelf?'Chưa có truyện nào được đánh dấu đã đọc.':'Tất cả truyện đã được chuyển sang mục Đã đọc.'}</p>}</section></>}{manage&&<LibraryGroups groups={groups} onClose={()=>setManage(false)}/>} {selected&&<div class="dialog-backdrop"><section class="dialog" role="dialog" aria-label="Quản lý truyện"><h2>Quản lý truyện</h2><label class="field">Tên hiển thị<input value={name} onInput={e=>setName(e.currentTarget.value)}/></label><button onClick={()=>void db.documents.update(selected.id,{displayName:name.trim()||selected.displayName}).then(()=>setEdit(undefined))}>Lưu tên</button><h3>Nhóm</h3>{groups.map(g=><label class="row"><input type="checkbox" checked={selected.groupIds.includes(g.id)} onChange={e=>void assignGroup(selected.id,g.id,e.currentTarget.checked)}/>{g.name}</label>)}<p class="muted">File nguồn: {(selected.bytes/1048576).toFixed(2)} MiB</p>{selected.syncEnabled?<><p class="muted">Để xóa bản trên đám mây, vào Google Drive → Thư viện trên Drive → Xóa trên Drive.</p>
 {selected.localState==='ready'&&<button onClick={()=>void removeDocument(selected.id,true).then(()=>setEdit(undefined)).catch(e=>setError(String(e)))}>Gỡ bản cục bộ</button>}</>:
 <button class="danger" onClick={()=>void removeDocument(selected.id).then(()=>setEdit(undefined)).catch(e=>setError(String(e)))}>Xóa khỏi thư viện</button>}<button onClick={()=>setEdit(undefined)}>Đóng</button></section></div>}</>;
}
