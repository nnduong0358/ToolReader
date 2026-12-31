import {useCallback,useEffect,useMemo,useRef,useState} from 'preact/hooks';
import {db,type ReplacementRule,type ReadingState} from '../../storage/db';
import {useLive} from '../../storage/use-live';
import {openContent} from '../../content/content-service';
import {refreshTxtToc} from '../../content/refresh-txt-toc';
import {TXT_TOC_VERSION} from '../../content/normalize/toc';
import {navigate} from '../../app/routes';
import {saveReading} from '../../storage/reading-repository';
import {markOpened} from '../../storage/recent-repository';
import {getImportState,cancelImport,retryImport} from '../../content/import-coordinator';
import {EncodingDialog} from '../library/EncodingDialog';
import {VirtualContent} from './VirtualContent';
import type {ReadingAnchor} from '../../content/locators';
import {anchorFor} from './reading-anchor';
import {getPreferences} from '../../storage/preferences-repository';
import {DEFAULT_PREFERENCES,readerColors,type Preferences} from '../settings/preferences-model';
import {SettingsPanel} from '../settings/SettingsPanel';
import {TocPanel,activeTocIndex} from './TocPanel';
import {BookmarkPanel} from './BookmarkPanel';
import {SearchPanel} from './SearchPanel';
import {PagedContent} from './PagedContent';
import {ReaderToolbar} from './ReaderToolbar';
import {PageControls} from './PageControls';
import {activeRules} from '../../storage/dictionary-repository';
import {SelectionReplace} from './SelectionReplace';
import {ImageViewer} from '../../components/ImageViewer';
import {CompanionResourceDialog} from '../library/CompanionResourceDialog';
import './reader.css';

const NO_RULES:ReplacementRule[]=[];
const PANEL_LABELS={toc:'Mục lục',search:'Tìm kiếm',bookmarks:'Dấu trang',settings:'Cài đặt'};

export function Reader({documentId}:{documentId:string}){
 const checkpoint=useRef<()=>void>();
 const [viewMode,setViewMode]=useState<'reflow'|'fixed'>();
 const [companions,setCompanions]=useState(false);
 const state=useLive<ReadingState|undefined|null>(()=>db.reading.get(documentId),[documentId],null);
 const savedView=state?.anchor.viewId;
 const selectedViewMode=viewMode??(savedView==='fixed'||savedView==='reflow'?savedView:undefined);
 const content=useLive(()=>openContent(documentId,selectedViewMode),[documentId,selectedViewMode],undefined as Awaited<ReturnType<typeof openContent>>|undefined);
 const job=useLive(()=>getImportState(documentId),[documentId],undefined);
 const storedPrefs=useLive<Preferences|undefined>(()=>getPreferences(),[],undefined);
 const prefs=storedPrefs??DEFAULT_PREFERENCES;
 const [encoding,setEncoding]=useState(false);
 const [zoom,setZoom]=useState<string>();
 const [progress,setProgress]=useState(0);
 const [controlsOpen,setControlsOpen]=useState(false);
 const [panel,setPanel]=useState<keyof typeof PANEL_LABELS>();
 const [jump,setJump]=useState<ReadingAnchor&{toTop?:boolean}>();
 const [firstAnchor,setFirstAnchor]=useState<ReadingAnchor>();
 const [tocError,setTocError]=useState(false);
 const [chapterBubble,setChapterBubble]=useState<{current:number;total:number}>();
 const bubbleTimer=useRef<number>();
 const doc=content?.document;
 const revision=content?.revision;
 const view=content?.view;
 const tocEntries=revision?.toc.filter(t=>t.targetAnchor.viewId===view?.id)??[];
 const [showOriginal,setShowOriginal]=useState(false);
 const storedRules=useLive(()=>activeRules(documentId),[documentId],NO_RULES);
 const rulesKey=useMemo(()=>JSON.stringify(storedRules.map(r=>[r.id,r.sourceText,r.replacementText,r.caseSensitive,r.wholeWord,r.enabled])),[storedRules]);
 const stableRules=useMemo(()=>storedRules,[rulesKey]);
 const rules=showOriginal?NO_RULES:stableRules;

 const refreshRevisionId=panel==='toc'&&doc?.format==='txt'&&revision?.state==='ready'&&
  (revision.tocVersion??0)<TXT_TOC_VERSION?revision.id:undefined;
 useEffect(()=>{
  setTocError(false);
  if(!refreshRevisionId)return;
  let active=true;
  void refreshTxtToc(refreshRevisionId).catch(()=>{if(active)setTocError(true);});
  return ()=>{active=false;};
 },[refreshRevisionId]);

 useEffect(()=>{if(revision?.state==='ready')void markOpened(documentId);},[documentId,revision?.state]);
 useEffect(()=>{if(state)setProgress(state.progressRatio);},[state?.progressRatio]);
 useEffect(()=>{
  if(revision&&view?.batchCount)void db.batches.get([revision.id,view.id,0]).then(batch=>{
   if(batch?.blocks[0])setFirstAnchor(anchorFor(batch.blocks[0],revision,view.id,0));
  });
 },[revision?.id,view?.id,Boolean(view?.batchCount)]);

 const onAnchor=useCallback((anchor:ReadingAnchor,ratio:number,capturedAt?:number)=>{
  setProgress(ratio);
  void saveReading(documentId,anchor,ratio,capturedAt);
 },[documentId]);

 useEffect(()=>()=>{clearTimeout(bubbleTimer.current);},[]);

 useEffect(()=>{
  if(!revision||!view||!tocEntries.length)return;
  function onKeyDown(e:KeyboardEvent){
   if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
   if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
   if(encoding||companions||zoom)return;
   const target=e.target as HTMLElement|null;
   if(target&&(target.isContentEditable||['INPUT','TEXTAREA','SELECT'].includes(target.tagName)))return;
   const currentAnchor=jump??state?.anchor??firstAnchor;
   const currentIndex=activeTocIndex(tocEntries,currentAnchor);
   const nextIndex=e.key==='ArrowLeft'?currentIndex-1:currentIndex+1;
   if(nextIndex<0||nextIndex>=tocEntries.length)return;
   e.preventDefault();
   setJump({...tocEntries[nextIndex].targetAnchor,toTop:true});
   setChapterBubble({current:nextIndex+1,total:tocEntries.length});
   clearTimeout(bubbleTimer.current);
   bubbleTimer.current=window.setTimeout(()=>setChapterBubble(undefined),5000);
  }
  window.addEventListener('keydown',onKeyDown);
  return()=>window.removeEventListener('keydown',onKeyDown);
 },[revision?.id,view?.id,tocEntries,jump,state?.anchor,firstAnchor,encoding,companions,zoom]);

 function go(target:ReadingAnchor){setJump({...target});setPanel(undefined);}
 function openPanel(target:keyof typeof PANEL_LABELS){
  if(target==='settings')checkpoint.current?.();
  setPanel(target);
 }
 function toggleControls(){
  setControlsOpen(!controlsOpen);
  if(controlsOpen)setPanel(undefined);
  else openPanel('settings');
 }
 function fullscreen(){
  if(document.fullscreenElement)void document.exitFullscreen();
  else void document.documentElement.requestFullscreen?.();
 }
 function openDictionary(){
  checkpoint.current?.();
  navigate(`/dictionary?document=${documentId}`);
 }

 const {paper,ink}=readerColors(prefs);
 const fixedPageCount=view?.mode==='fixed'?Math.min(view.pageCount??view.blockCount,view.blockCount):0;
 const fixedPage=state?.anchor.sourceLocator.kind==='pdf'?Math.min(Math.max(0,fixedPageCount-1),state.anchor.sourceLocator.page-1):0;
 function jumpPdf(page:number){
  if(!revision||!view||page<0||page>=fixedPageCount)return;
  go({
   sourceHash:revision.sourceHash,revisionId:revision.id,viewId:view.id,blockId:`${view.id}-${page}`,
   sourceLocator:{kind:'pdf',page:page+1},affinity:'before',positionRatio:page/Math.max(1,fixedPageCount-1),
  });
 }
 const style={
  '--reader-width':`${prefs.contentWidth}px`,
  '--reader-font':prefs.fontFamily===DEFAULT_PREFERENCES.fontFamily?'var(--serif)':prefs.fontFamily,
  '--reader-size':`${prefs.fontSize}px`,'--reader-line':prefs.lineHeight,
  '--reader-spacing':`${prefs.paragraphSpacing}em`,'--reader-align':prefs.alignment,
  '--reader-paper':paper,'--reader-ink':ink,
 };

 return <div class={`reader-shell${controlsOpen?' controls-open':''}`} style={style}>
  <button class="reader-menu-toggle" aria-expanded={controlsOpen} aria-controls="reader-chrome"
   aria-label={controlsOpen?'Ẩn điều khiển đọc':'Mở điều khiển đọc'} onClick={toggleControls}>
   <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.7" stroke-linecap="round">
    {controlsOpen?<path d="m6 6 12 12M18 6 6 18"/>:<path d="M4 6h16M4 12h16M4 18h16"/>}
   </svg>
  </button>
  <div id="reader-chrome" class="reader-chrome" hidden={!controlsOpen}>
   {controlsOpen&&<>
    <header class="reader-header">
     <button class="icon-button" aria-label="Về thư viện" onClick={()=>{checkpoint.current?.();navigate('/');}}>←</button>
     <div class="reader-title"><h2>{doc?.displayName??'Đang mở truyện…'}</h2>
      <small>{doc?.format.toUpperCase()} {revision?.encodingProfile&&`· ${revision.encodingProfile}`}</small>
     </div>
     {doc?.format==='txt'&&<button onClick={()=>setEncoding(true)}>Bảng mã</button>}
     {(doc?.format==='html'||doc?.format==='md')&&<button onClick={()=>setCompanions(true)}>Ảnh đi kèm</button>}
     {doc?.format==='pdf'&&<button onClick={()=>setViewMode(view?.mode==='fixed'?'reflow':'fixed')}>
      {view?.mode==='fixed'?'Đọc văn bản':'Trang PDF'}
     </button>}
     <span class="muted">{Math.round(progress*100)}%</span>
    </header>
    <ReaderToolbar onOpen={openPanel} onFullscreen={fullscreen}/>
    {panel&&<aside class="reader-drawer" key={panel} role="dialog" aria-label={PANEL_LABELS[panel]}>
     <header class="drawer-head"><h2>{panel==='settings'?'Cài đặt đọc':PANEL_LABELS[panel]}</h2>
      <button aria-label="Đóng bảng" onClick={()=>setPanel(undefined)}>×</button>
     </header>
     {panel==='toc'&&<>
      {refreshRevisionId&&<p class="notice" role="status">{tocError?'Chưa cập nhật được mục lục.':'Đang cập nhật mục lục…'}</p>}
      <TocPanel anchor={state?.anchor??firstAnchor} entries={tocEntries} onNavigate={target=>{setJump({...target,toTop:true});setPanel(undefined);}}/>
     </>}
     {panel==='search'&&revision&&view&&<SearchPanel revision={revision} view={view} rules={rules} onNavigate={target=>setJump({...target})}/>}
     {panel==='bookmarks'&&<BookmarkPanel documentId={documentId} anchor={state?.anchor??firstAnchor} onNavigate={go}/>}
     {panel==='settings'&&<>
      <section class="reader-dictionary stack" aria-label="Từ điển">
       <h3>Từ điển</h3>
       <div class="row">
        <button onClick={()=>setShowOriginal(value=>!value)}>{showOriginal?'Hiện bản đổi từ':'Xem bản gốc'}</button>
        <button onClick={openDictionary}>Quản lý từ điển</button>
       </div>
       <label class="row">
        <input type="checkbox" checked={doc?.globalDictionaryEnabled!==false}
         onChange={e=>void db.documents.update(documentId,{globalDictionaryEnabled:e.currentTarget.checked})}/>
        Dùng từ điển chung
       </label>
      </section>
      <SettingsPanel documentId={documentId} fixedLayout={view?.mode==='fixed'}
       onChange={()=>{if(state?.anchor)setJump({...state.anchor});}}/>
     </>}
    </aside>}
   </>}
  </div>
  {job&&!['ready','failed','cancelled'].includes(job.state)&&<div class="reader-import-progress notice">
   Đang nhập tài liệu · {Math.round(job.progress*100)}% <button onClick={()=>void cancelImport(job.id)}>Hủy</button>
  </div>}
  {revision?.warnings.length?<details class="notice reader-warnings">
   <summary>{revision.warnings.length} lưu ý về tài liệu</summary>
   {revision.warnings.slice(0,20).map(w=><p>{w}</p>)}
  </details>:null}
  {doc?.error&&<div role="alert" class="notice error">
   {doc.error} <button onClick={()=>void retryImport(documentId)}>Thử lại</button>
  </div>}
  {revision&&view&&view.batchCount>0&&state!==null&&storedPrefs?
   (prefs.mode==='paged'&&view.mode!=='fixed'&&revision.state==='ready'?
    <PagedContent checkpoint={checkpoint} revision={revision} view={view} wordsPerPage={prefs.wordsPerPage} anchor={state?.anchor}
     jump={jump} onAnchor={onAnchor} onZoom={setZoom} rules={rules} showControls={controlsOpen}/>:
    <VirtualContent checkpoint={checkpoint} revision={revision} view={view} anchor={state?.anchor}
     jump={jump} onAnchor={onAnchor} onZoom={setZoom} rules={rules}/>):
   <main class="reader-loading"><p>{doc?.error??'Đang chuẩn bị nội dung…'}</p></main>}
  {controlsOpen&&fixedPageCount>0&&<PageControls page={fixedPage} total={fixedPageCount} onPage={jumpPdf}/>}
  {chapterBubble&&<div class="chapter-bubble" role="status" aria-live="polite">{chapterBubble.current}/{chapterBubble.total}</div>}
  {revision&&view&&<SelectionReplace key={`${revision.id}:${view.id}`} documentId={documentId}
   revisionId={revision.id} viewId={view.id} rules={rules}/>}
  {encoding&&doc&&<EncodingDialog doc={doc} onClose={()=>setEncoding(false)}/>}
  {companions&&doc&&<CompanionResourceDialog doc={doc} onClose={()=>setCompanions(false)}/>}
  {zoom&&<ImageViewer url={zoom} onClose={()=>setZoom(undefined)}/>}
 </div>;
}
