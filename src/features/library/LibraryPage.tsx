import {useEffect,useState} from 'preact/hooks';
import {db} from '../../storage/db';
import {useLive} from '../../storage/use-live';
import {navigate} from '../../app/routes';
import {ImportPanel} from './ImportPanel';
import {LibraryFilters,type Filters} from './LibraryFilters';
import {filterDocuments} from './library-query';
import {LibraryGroups} from './LibraryGroups';
import {DocumentShelfLabel,shelfLabels} from './DocumentShelfLabel';
import {assignGroup} from '../../storage/groups-repository';
import {removeDocument} from '../../storage/library-removal';
import {removeRecent} from '../../storage/recent-repository';
import {documentShelf,documentShelves,type DocumentRecord,type DocumentShelf} from '../../storage/document-model';
import {setDocumentShelf} from '../../storage/document-repository';
import {prepareWriter,writerReady} from '../../pwa/offline-readiness';

const shelfTitles:Record<DocumentShelf,string>={
 ...shelfLabels,
 read:'Truyện đã đọc',
 archived:'Truyện lưu trữ',
};
const shelfTabs={...shelfTitles,read:shelfLabels.read};
const shelfActions:Record<DocumentShelf,string>={
 main:'Đưa về danh sách chính',
 read:'Đánh dấu đã đọc',
 archived:'Lưu trữ truyện',
 dropped:'Bỏ truyện',
};

export function LibraryPage(){
 const docs=useLive(()=>db.documents.toArray(),[],[]);
 const states=useLive(()=>db.reading.toArray(),[],[]);
 const groups=useLive(()=>db.groups.filter(g=>!g.deleted).toArray(),[],[]);
 const recent=useLive(()=>db.recent.filter(r=>!r.removed).toArray(),[],[]);
 const usage=useLive(async()=> (await db.blobs.toArray()).reduce((n,b)=>n+b.byteLength,0),[],0);
 const [filters,setFilters]=useState<Filters>({query:'',group:'all',format:'all',status:'all',sort:'recent'});
 const [manage,setManage]=useState(false);
 const [editId,setEditId]=useState<string>();
 const [name,setName]=useState('');
 const [error,setError]=useState('');
 const [wordReady,setWordReady]=useState(false);
 const [download,setDownload]=useState<number>();
 const [opening,setOpening]=useState<string>();
 const [activeShelf,setActiveShelf]=useState<DocumentShelf>('main');

 const counts={main:0,read:0,archived:0,dropped:0};
 for(const doc of docs)counts[documentShelf(doc)]++;
 const shelfDocs=docs.filter(doc=>documentShelf(doc)===activeShelf);
 const visible=filterDocuments(shelfDocs,states,filters);
 const shelfById=new Map(shelfDocs.map(doc=>[doc.id,doc]));
 const recentBooks=activeShelf==='main'&&!filters.query
  ?recent.filter(item=>shelfById.has(item.documentId)).sort((a,b)=>b.lastOpenedAt-a.lastOpenedAt).slice(0,5)
  :[];
 const progress=new Map(states.map(s=>[s.documentId,s.progressRatio]));
 const selected=docs.find(doc=>doc.id===editId);
 const selectedShelf=selected?documentShelf(selected):'main';
 const showError=(e:unknown)=>setError(e instanceof Error?e.message:String(e));

 useEffect(()=>{void writerReady().then(setWordReady).catch(()=>{});},[]);
 async function move(doc:DocumentRecord,shelf:DocumentShelf){
  setError('');
  try{
   await setDocumentShelf(doc.id,shelf);
   setEditId(undefined);
  }catch(e){showError(e);}
 }
 async function remove(doc:DocumentRecord,localOnly:boolean){
  setError('');
  try{
   await removeDocument(doc.id,localOnly);
   setEditId(undefined);
  }catch(e){showError(e);}
 }
 async function open(doc:DocumentRecord){
  if(opening)return;
  if(doc.localState==='remote-only'){
   if(!doc.syncEnabled){setError('Truyện cần tệp nguồn. Chọn Thêm truyện và chọn lại tệp gốc.');return;}
   if(!navigator.onLine){setError('Cần có mạng để tải truyện từ Drive lần đầu.');return;}
   setOpening(doc.displayName);
   setError('');
   try{
    const {currentAccount}=await import('../../sync/auth');
    const account=currentAccount();
    if(!account){navigate('/drive?open='+encodeURIComponent(doc.id));return;}
    const {downloadDocument}=await import('../../sync/document-sync');
    if(!await downloadDocument(account,doc.id))return;
   }catch(e){showError(e);return;}
   finally{setOpening(undefined);}
   if(location.pathname!=='/')return;
  }
  navigate('/read/'+encodeURIComponent(doc.id));
 }

 return <>
  <header class="page-header">
   <div>
    <h1>Thư viện</h1>
    <p class="muted">{docs.length===0?'Thêm file truyện để bắt đầu đọc.':`${docs.length} truyện · ${(usage/1048576).toFixed(1)} MiB trên thiết bị`}</p>
   </div>
   {docs.length>0&&<ImportPanel compact/>}
  </header>
  <div class="row" style={{marginBottom:'16px'}}>
   <button onClick={()=>setManage(true)}>Nhóm truyện</button>
   {wordReady?<span class="muted">Word cũ đã sẵn sàng offline</span>:
    <button disabled={download!==undefined} onClick={()=>{
     setDownload(0);
     void prepareWriter(setDownload).then(()=>setWordReady(true)).catch(showError).finally(()=>setDownload(undefined));
    }}>{download!==undefined?`Đang tải ${Math.round(download*100)}%`:'Chuẩn bị DOC offline'}</button>}
  </div>
  {opening&&<p role="status" class="notice">Đang tải “{opening}” từ Drive…</p>}
  {error&&!selected&&<p role="alert" class="notice error">{error}</p>}
  {docs.length===0?<ImportPanel/>:<>
   <div class="row library-shelves" role="group" aria-label="Danh sách truyện">
    {documentShelves.map(shelf=><button key={shelf} class={activeShelf===shelf?'primary':''}
     aria-pressed={activeShelf===shelf} onClick={()=>setActiveShelf(shelf)}>{shelfTabs[shelf]} ({counts[shelf]})</button>)}
   </div>
   <LibraryFilters value={filters} groups={groups} formats={[...new Set(docs.map(doc=>doc.format))]} onChange={setFilters}/>
   {recentBooks.length>0&&<section class="section">
    <h2 class="section-title">Đọc gần đây</h2>
    <div class="row recent-list">
     {recentBooks.map(item=>{
      const doc=shelfById.get(item.documentId)!;
      return <div class="recent-item" key={doc.id}>
       <button onClick={()=>void open(doc)}>{doc.displayName}</button>
       <button aria-label={`Gỡ lịch sử ${doc.displayName}`} onClick={()=>void removeRecent(doc.id)}>×</button>
      </div>;
     })}
    </div>
   </section>}
   <section class="section">
    <h2 class="section-title">{shelfTitles[activeShelf]}</h2>
    <div class="library-grid">{visible.map(doc=>{
     const shelf=documentShelf(doc);
     const ratio=progress.get(doc.id)??0;
     const availability=doc.localState==='ready'?'Sẵn sàng offline':doc.localState==='importing'?'Đang nhập':
      doc.localState==='remote-only'?(doc.syncEnabled?'Trên Drive':'Thiếu file nguồn'):'Lỗi nhập';
     const quickShelf=shelf==='main'?'read':'main';
     return <article class="book-card" key={doc.id}>
      <button class="book-open" onClick={()=>void open(doc)}>
       <div class="book-cover" aria-hidden="true">{doc.displayName.slice(0,1).toUpperCase()}</div>
       <span class="status-pill">{doc.format.toUpperCase()} · {availability}</span>
       <DocumentShelfLabel shelf={shelf}/>
       <h3>{doc.displayName}</h3>
       <div class="progress-track"><span style={{width:`${ratio*100}%`}}/></div>
       <p class="muted">{Math.round(ratio*100)}% · {ratio?'Đọc tiếp':'Bắt đầu đọc'}</p>
      </button>
      <button class="book-read-toggle" onClick={()=>void move(doc,quickShelf)}>{shelfActions[quickShelf]}</button>
      <button class="book-settings" aria-label={`Quản lý ${doc.displayName}`} onClick={()=>{
       setError('');
       setEditId(doc.id);
       setName(doc.displayName);
      }}>⋯</button>
     </article>;
    })}</div>
    {visible.length===0&&<p class="empty-state muted">{shelfDocs.length?'Không tìm thấy truyện phù hợp.':'Mục này chưa có truyện.'}</p>}
   </section>
  </>}
  {manage&&<LibraryGroups groups={groups} onClose={()=>setManage(false)}/>}
  {selected&&<div class="dialog-backdrop">
   <section class="dialog" role="dialog" aria-label="Quản lý truyện">
    <h2>Quản lý truyện</h2>
    {error&&<p role="alert" class="notice error">{error}</p>}
    <label class="field">Tên hiển thị<input value={name} onInput={e=>setName(e.currentTarget.value)}/></label>
    <button onClick={()=>void db.documents.update(selected.id,{displayName:name.trim()||selected.displayName})
     .then(()=>setEditId(undefined)).catch(showError)}>Lưu tên</button>
    <div class="row"><h3>Trạng thái</h3><DocumentShelfLabel shelf={selectedShelf}/></div>
    <div class="row">
     {documentShelves.filter(shelf=>shelf!==selectedShelf).map(shelf=>
      <button key={shelf} onClick={()=>void move(selected,shelf)}>{shelfActions[shelf]}</button>)}
    </div>
    <h3>Nhóm</h3>
    {groups.map(g=><label class="row" key={g.id}>
     <input type="checkbox" checked={selected.groupIds.includes(g.id)} onChange={e=>
      void assignGroup(selected.id,g.id,e.currentTarget.checked).catch(showError)}/>{g.name}
    </label>)}
    <p class="muted">File nguồn · {(selected.bytes/1048576).toFixed(2)} MiB</p>
    {selectedShelf==='archived'?<p class="muted">Trạng thái lưu trữ bảo vệ bản trên thiết bị và trên Drive.</p>:
     selected.syncEnabled?<><p class="muted">Để xóa bản trên đám mây, vào Google Drive → Thư viện trên Drive → Xóa trên Drive.</p>
      {selected.localState==='ready'&&<button onClick={()=>void remove(selected,true)}>Gỡ bản cục bộ</button>}</>:
      <button class="danger" onClick={()=>void remove(selected,false)}>Xóa khỏi thư viện</button>}
    <button onClick={()=>setEditId(undefined)}>Đóng</button>
   </section>
  </div>}
 </>;
}
