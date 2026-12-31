import {useEffect,useRef,useState} from 'preact/hooks';
import type {ContentRevision,ContentView} from '../../content/revision';
import type {ReadingAnchor} from '../../content/locators';
import type {ReplacementRule} from '../../storage/db';
import {db} from '../../storage/db';
import {buildPageIndex,loadPage,type PageIndex,type PageRef,type ReaderBlock} from '../../content/projection/page-index';
import {projectText} from '../../content/projection/text-projection';
import {anchorFor} from './reading-anchor';
import {RenderBlocks} from './VirtualContent';
import {PageControls} from './PageControls';

function findPage(index:PageIndex,target?:ReadingAnchor){
 if(!target?.blockId)return -1;
 const offset=target.textOffset??0;
 const exact=index.findIndex(p=>p.some(ref=>ref.id===target.blockId&&offset>=ref.sourceStart&&(offset<ref.sourceEnd||ref.sourceStart===ref.sourceEnd)));
 if(exact>=0)return exact;
 const atEnd=index.findIndex(p=>p.some(ref=>ref.id===target.blockId&&offset===ref.sourceEnd));
 if(atEnd>=0)return atEnd;
 return index.findIndex(p=>p.some(ref=>ref.id===target.blockId));
}

function findRefIndex(refs:PageRef[]|undefined,target?:ReadingAnchor){
 if(!refs||!target?.blockId)return -1;
 const offset=target.textOffset??0;
 const exact=refs.findIndex(ref=>ref.id===target.blockId&&offset>=ref.sourceStart&&(offset<ref.sourceEnd||ref.sourceStart===ref.sourceEnd));
 if(exact>=0)return exact;
 const atEnd=refs.findIndex(ref=>ref.id===target.blockId&&offset===ref.sourceEnd);
 if(atEnd>=0)return atEnd;
 return refs.findIndex(ref=>ref.id===target.blockId);
}

export function PagedContent({revision,view,wordsPerPage,anchor,jump,onAnchor,onZoom,rules=[],showControls,checkpoint}:{
 revision:ContentRevision;
 view:ContentView;
 wordsPerPage:number;
 anchor?:ReadingAnchor;
 jump?:ReadingAnchor&{toTop?:boolean};
 onAnchor:(a:ReadingAnchor,r:number,capturedAt?:number)=>void;
 onZoom?:(url:string)=>void;
 rules?:ReplacementRule[];
 showControls:boolean;
 checkpoint?:{current:(()=>void)|undefined};
}){
 const scrollRef=useRef<HTMLDivElement>(null);
 const [pages,setPages]=useState<PageIndex>([]),[page,setPage]=useState(0),[blocks,setBlocks]=useState<ReaderBlock[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const [seekTick,setSeekTick]=useState(0);
 const pendingAnchor=useRef(anchor);
 const seekTarget=useRef<{anchor:ReadingAnchor;persist:boolean}|undefined>(anchor?{anchor,persist:false}:undefined);
 const seeking=useRef(false);
 const manual=useRef(false);
 const latestAnchor=useRef(anchor);
 latestAnchor.current=anchor;

 useEffect(()=>{
  let active=true;
  const startAnchor=latestAnchor.current;
  pendingAnchor.current=startAnchor;
  seekTarget.current=startAnchor?{anchor:startAnchor,persist:false}:undefined;
  manual.current=false;
  setPages([]);setBlocks([]);setLoading(true);setError('');
  const progress=(index:PageIndex)=>{
   if(!active)return;
   setPages(index);
   if(!manual.current){
    const target=findPage(index,pendingAnchor.current);
    if(target>=0)setPage(target);
    else if(!pendingAnchor.current)setPage(0);
   }
  };
  void buildPageIndex(revision,view,wordsPerPage,rules,()=>active,progress).then(index=>{
   if(!active)return;
   setPages(index);
   if(!manual.current){
    const target=findPage(index,pendingAnchor.current);
    setPage(target>=0?target:Math.max(0,Math.min(index.length-1,Math.floor((pendingAnchor.current?.positionRatio??0)*index.length))));
   }
   setLoading(false);
  }).catch(e=>{if(active){setError(String(e));setLoading(false);}});
  return()=>{active=false;};
 },[revision.id,view.id,view.batchCount,wordsPerPage,rules]);

 useEffect(()=>{
  if(!jump)return;
  const {toTop,...cleanJump}=jump;
  pendingAnchor.current=cleanJump;
  const target=findPage(pages,cleanJump);
  manual.current=target>=0;
  if(toTop){
   seekTarget.current=undefined;
   if(target>=0){
    if(target===page){
     if(scrollRef.current)scrollRef.current.scrollTop=0;
    }else{
     setPage(target);
    }
    const order=Number(cleanJump.blockId?.split('-').at(-1)??0);
    const ratio=view.blockCount>1&&Number.isFinite(order)?order/(view.blockCount-1):target/Math.max(1,pages.length-1);
    onAnchor(cleanJump,Math.min(1,Math.max(0,ratio)));
   }
   return;
  }
  seekTarget.current={anchor:cleanJump,persist:true};
  if(target>=0){
   if(target===page)setSeekTick(tick=>tick+1);
   else setPage(target);
  }
 },[jump]);

 useEffect(()=>{
  let active=true;
  const refs=pages[page];
  if(refs){
   void loadPage(revision.id,view.id,refs,rules).then(value=>{
    if(active)setBlocks(value);
   }).catch(e=>{if(active)setError(String(e));});
  }
  return()=>{active=false;};
 },[pages[page],revision.id,view.id,rules]);

 useEffect(()=>{
  const pending=seekTarget.current;
  const refs=pages[page];
  const scroller=scrollRef.current;
  if(!pending||!refs||!blocks.length||!scroller)return;
  const target=pending.anchor;
  const refIndex=findRefIndex(refs,target);
  if(refIndex<0)return;
  const ref=refs[refIndex];
  const block=blocks[refIndex];
  if(!block)return;
  let cancelled=false;
  seeking.current=true;
  const frame=requestAnimationFrame(()=>{
   if(cancelled)return;
   const container=scrollRef.current;
   if(!container){seeking.current=false;return;}
   const candidates=container.querySelectorAll<HTMLElement>(`[data-block="${CSS.escape(ref.id)}"]`);
   const element=[...candidates].find(el=>Number(el.dataset.displayOffset??0)===ref.start)??candidates[0];
   if(!element){seeking.current=false;return;}
   let top=element.getBoundingClientRect().top;
   if(block.kind==='text'&&target.textOffset!==undefined){
    const localSourceOffset=Math.max(0,target.textOffset-ref.sourceStart);
    const displayLen=block.text.length;
    if(localSourceOffset>0&&displayLen>0){
     let offset=localSourceOffset;
     if(rules.length&&ref.sourceEnd>ref.sourceStart){
      offset=Math.min(displayLen-1,Math.round(localSourceOffset*(displayLen/(ref.sourceEnd-ref.sourceStart))));
     }else{
      offset=Math.min(displayLen-1,localSourceOffset);
     }
     if(offset>0){
      const walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT);
      let remaining=offset;
      for(let node=walker.nextNode();node;node=walker.nextNode()){
       const length=node.textContent?.length??0;
       if(remaining<length){
        const range=document.createRange();
        range.setStart(node,remaining);
        range.setEnd(node,remaining+1);
        top=range.getBoundingClientRect().top;
        break;
       }
       remaining-=length;
      }
     }
    }
   }
   const delta=top-container.getBoundingClientRect().top-6;
   container.scrollTop+=delta;
   seekTarget.current=undefined;
   seeking.current=false;
   if(pending.persist){
    const ratio=view.blockCount>1?block.order/(view.blockCount-1):0;
    const next=anchorFor(block,revision,view.id,ratio);
    next.textOffset=target.textOffset??ref.sourceStart;
    onAnchor(next,ratio);
   }
  });
  return()=>{cancelled=true;cancelAnimationFrame(frame);seeking.current=false;};
 },[blocks,page,pages,seekTick,revision.id,view.id,view.blockCount,rules,onAnchor]);

 useEffect(()=>{
  const scroller=scrollRef.current;
  const refs=pages[page];
  if(!scroller||!refs||!blocks.length)return;
  const element:HTMLDivElement=scroller;
  let timer:number|undefined;
  async function persistVisible(){
   if(seeking.current||!element.isConnected)return;
   const capturedAt=Date.now();
   const box=element.getBoundingClientRect();
   const current=[...element.querySelectorAll<HTMLElement>('[data-block]')].find(node=>{
    const rect=node.getBoundingClientRect();
    return rect.bottom>=box.top+5&&rect.top<=box.bottom;
   });
   if(!current)return;
   const id=current.dataset.block;
   const displayOffset=Number(current.dataset.displayOffset??0);
   const refIndex=refs.findIndex(r=>r.id===id&&r.start===displayOffset);
   if(refIndex<0)return;
   const ref=refs[refIndex];
   let localOffset=0;
   const rect=current.getBoundingClientRect();
   const caret=document.caretRangeFromPoint(Math.max(box.left+1,rect.left+1),Math.max(box.top+5,rect.top+1));
   if(caret&&current.contains(caret.startContainer)){
    const prefix=document.createRange();
    prefix.selectNodeContents(current);
    prefix.setEnd(caret.startContainer,caret.startOffset);
    localOffset=prefix.toString().length;
   }
   const batch=await db.batches.get([revision.id,view.id,ref.batch]);
   const block=batch?.blocks[ref.block];
   if(!block)return;
   const ratio=view.blockCount>1?block.order/(view.blockCount-1):0;
   const next=anchorFor(block,revision,view.id,ratio);
   if(block.kind==='text'){
    const projectedOffset=ref.start+localOffset;
    next.textOffset=rules.length?projectText(block.text,rules).offsets[projectedOffset]??ref.sourceStart:projectedOffset;
   }
   if(!seeking.current)onAnchor(next,ratio,capturedAt);
  }
  const saveNow=()=>{if(timer)clearTimeout(timer);void persistVisible();};
  const handle=()=>{if(timer)clearTimeout(timer);if(!seeking.current)timer=window.setTimeout(()=>void persistVisible(),180);};
  const visibility=()=>{if(document.visibilityState==='hidden')saveNow();};
  if(checkpoint)checkpoint.current=saveNow;
  element.addEventListener('scroll',handle,{passive:true});
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('pagehide',saveNow);
  return()=>{
   element.removeEventListener('scroll',handle);
   document.removeEventListener('visibilitychange',visibility);
   window.removeEventListener('pagehide',saveNow);
   if(timer)clearTimeout(timer);
   if(checkpoint?.current===saveNow)checkpoint.current=undefined;
  };
 },[blocks,page,pages,revision.id,view.id,view.blockCount,onAnchor,rules,checkpoint]);

 function change(n:number){
  if(n<0||n>=pages.length)return;
  manual.current=true;
  seekTarget.current=undefined;
  setPage(n);
  const ref=pages[n][0];
  if(ref){
   void loadPage(revision.id,view.id,[ref],rules).then(value=>{
    const block=value[0];
    if(block){
     const ratio=view.blockCount>1?block.order/(view.blockCount-1):n/Math.max(1,pages.length-1);
     const next=anchorFor(block,revision,view.id,ratio);
     next.textOffset=ref.sourceStart;
     onAnchor(next,ratio);
    }
   });
  }
 }

 return <>{error?<p class="notice error">{error}</p>:!blocks.length?<div class="reader-loading">Đang tính trang…</div>:<div ref={scrollRef} class="reader-scroll" key={page}><div class="reading-text"><RenderBlocks blocks={blocks} onZoom={onZoom}/></div></div>}{loading&&blocks.length>0&&<small class="muted" style={{textAlign:'center'}}>Đang lập chỉ mục các trang tiếp theo…</small>}{showControls&&<PageControls page={page} total={pages.length} onPage={change}/>}</>;
}
