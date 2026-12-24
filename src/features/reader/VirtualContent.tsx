import {useEffect,useLayoutEffect,useRef,useState} from 'preact/hooks';import {memo} from 'preact/compat';import {Virtualizer,observeElementRect,observeElementOffset,elementScroll} from '@tanstack/virtual-core';import {db} from '../../storage/db';import {useLive} from '../../storage/use-live';import {safeHref,type ContentBlock} from '../../content/model';import type {ContentRevision,ContentView,ContentBatch} from '../../content/revision';import type {ReadingAnchor} from '../../content/locators';import {anchorFor} from './reading-anchor';import {imageURL} from '../../content/asset-provider';import type {ReplacementRule} from '../../storage/db';import {projectText} from '../../content/projection/text-projection';import type {ReaderBlock} from '../../content/projection/page-index';import {PdfPageView} from './PdfPageView';
export function ImageView({block,onZoom}:{block:Extract<ContentBlock,{kind:'image'}>;onZoom?:(url:string)=>void}){
 const [url,setUrl]=useState<string>(),[failed,setFailed]=useState(false),[nearby,setNearby]=useState(false);const button=useRef<HTMLButtonElement>(null);
 useEffect(()=>{const element=button.current;if(!element)return;const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){setNearby(true);observer.disconnect();}},{root:element.closest('.reader-scroll'),rootMargin:'800px'});observer.observe(element);return()=>observer.disconnect();},[block.id,block.asset.kind]);
 useEffect(()=>{if(!nearby)return;let active=true;setUrl(undefined);setFailed(false);let current:string|undefined;void imageURL(block).then(value=>{current=value;if(active){setUrl(value);setFailed(!value);}else if(value)URL.revokeObjectURL(value);}).catch(()=>{if(active)setFailed(true);});return()=>{active=false;if(current)URL.revokeObjectURL(current);};},[nearby,block.id,block.asset]);
 const style=block.width&&block.height?{width:`${block.width}px`,aspectRatio:`${block.width}/${block.height}`}:undefined;
 if(block.asset.kind==='missing'||failed)return <span class="notice">Ảnh không khả dụng.{url&&<a href={url} download="anh-goc"> Tải ảnh gốc</a>}</span>;
 return <button ref={button} class={`image-trigger ${url?'':'image-loading'}`} style={style} aria-label="Phóng to ảnh" disabled={!url} onClick={()=>url&&onZoom?.(url)}>{url?<img class="inline-image" src={url} alt={block.alt??'Ảnh minh họa'} loading="lazy" onError={()=>setFailed(true)}/>:<small class="muted">Đang tải ảnh…</small>}</button>;
}
export function RenderBlock({block,onZoom,rules=[],inline=false}:{block:ReaderBlock;onZoom?:(url:string)=>void;rules?:ReplacementRule[];inline?:boolean}){
 const props={'data-block':block.id,'data-order':block.order,'data-display-offset':block.displayOffset,'data-batch-index':block.batchIndex};
 if(block.kind==='image'){
   if(block.asset.kind==='pdf-page')return <div {...props}><PdfPageView block={block} onZoom={onZoom}/></div>;
   return inline?<span {...props} class="inline-illustration"><ImageView block={block} onZoom={onZoom}/></span>:<div {...props} class="image-block"><ImageView block={block} onZoom={onZoom}/></div>;
 }
 const text=(rules.length?projectText(block.text,rules).text:block.text)||'\u00a0';
 let content:any=text;
 if(!rules.length&&block.runs?.length){const pieces=[];let offset=0;for(const run of block.runs){if(run.start<offset)continue;if(run.start>offset)pieces.push(block.text.slice(offset,run.start));const part=<span style={{fontWeight:run.bold?'bold':undefined,fontStyle:run.italic?'italic':undefined,textDecoration:run.underline?'underline':undefined}}>{block.text.slice(run.start,run.end)}</span>;pieces.push(run.href&&safeHref(run.href)?<a href={safeHref(run.href)} target="_blank" rel="noopener noreferrer">{part}</a>:part);offset=run.end;}if(offset<block.text.length)pieces.push(block.text.slice(offset));content=pieces;}
 return inline?<span {...props}>{content}</span>:block.role==='heading'?<h2 {...props}>{content}</h2>:<p {...props}>{content}</p>;
}
export function RenderBlocks({blocks,onZoom,rules}:{blocks:ReaderBlock[];onZoom?:(url:string)=>void;rules?:ReplacementRule[]}){
 const groups:ReaderBlock[][]=[];for(const block of blocks){const last=groups.at(-1);if(last&&block.groupId&&last[0].groupId===block.groupId&&!(block.kind==='image'&&block.asset.kind==='pdf-page'))last.push(block);else groups.push([block]);}
 return <>{groups.map((group,i)=>group.length===1?<RenderBlock key={`${group[0].id}-${i}`} block={group[0]} onZoom={onZoom} rules={rules}/>:<p key={`${group[0].id}-${i}`} class="mixed-paragraph">{group.map(block=><RenderBlock key={block.id} block={block} onZoom={onZoom} rules={rules} inline/>)}</p>)}</>;
}
const BatchView=memo(function BatchView({revisionId,viewId,index,onZoom,rules}:{revisionId:string;viewId:string;index:number;onZoom?:(url:string)=>void;rules?:ReplacementRule[]}){const batch=useLive(()=>db.batches.get([revisionId,viewId,index]),[revisionId,viewId,index],undefined);return batch?<RenderBlocks blocks={batch.blocks} onZoom={onZoom} rules={rules}/>:<p class="muted">Đang tải nội dung…</p>;});
export interface VirtualContentProps{revision:ContentRevision;view:ContentView;anchor?:ReadingAnchor;onAnchor:(anchor:ReadingAnchor,progress:number,capturedAt?:number)=>void;checkpoint?:{current:(()=>void)|undefined};onZoom?:(url:string)=>void;jump?:ReadingAnchor;rules?:ReplacementRule[];}
export function VirtualContent({revision,view,anchor,onAnchor,onZoom,jump,rules,checkpoint}:VirtualContentProps){
 const scrollRef=useRef<HTMLDivElement>(null);const [,redraw]=useState(0);const virtualRef=useRef<Virtualizer<HTMLDivElement,HTMLDivElement>|null>(null);
 const options={count:view.batchCount,getScrollElement:()=>scrollRef.current,estimateSize:()=>2800,scrollToFn:elementScroll,observeElementRect,observeElementOffset,overscan:1,onChange:()=>redraw(n=>n+1)};
 if(!virtualRef.current)virtualRef.current=new Virtualizer(options);const virtual=virtualRef.current;virtual.setOptions(options);
 useLayoutEffect(()=>virtual._didMount(),[virtual]);useLayoutEffect(()=>{virtual._willUpdate();});
 const initial=useRef('');const seeking=useRef(false);const seekSequence=useRef(0);const saveSequence=useRef(0);
 useEffect(()=>()=>{seekSequence.current++;seeking.current=false;},[]);
 virtual.shouldAdjustScrollPositionOnItemSizeChange=(item,_delta,instance)=>!seeking.current&&item.start<(instance.scrollOffset??0);
 function matches(block:ContentBlock,target:ReadingAnchor){
  const source=block.source, wanted=target.sourceLocator;
  if(source.kind==='pdf'&&wanted.kind==='pdf')return source.page===wanted.page;
  if(source.kind==='txt'&&wanted.kind==='txt')return source.byteStart<=wanted.byteStart&&source.byteEnd>=wanted.byteStart;
  return JSON.stringify(source)===JSON.stringify(wanted);
 }
 async function seek(target?:ReadingAnchor){
  if(!target||!view.batchCount)return;const sequence=++seekSequence.current;seeking.current=true;
  const same=target.revisionId===revision.id&&target.viewId===view.id;
  const order=Number(target.blockId?.split('-').at(-1));
  const query=db.batches.where('[revisionId+viewId]').equals([revision.id,view.id]);
  let item:ContentBatch|undefined;
  if(same&&Number.isFinite(order)){
   let low=0,high=view.batchCount-1;
   while(low<=high){const index=Math.floor((low+high)/2);const batch=await db.batches.get([revision.id,view.id,index]);if(!batch)break;if(order<batch.startOrder)high=index-1;else if(order>batch.endOrder)low=index+1;else{item=batch;break;}}
  }
  if(!item)item=await query.filter(batch=>batch.blocks.some(block=>matches(block,target))).first();
  const block=item?.blocks.find(b=>same&&b.id===target.blockId)??item?.blocks.find(b=>matches(b,target));
  const index=item?.index??Math.min(view.batchCount-1,Math.floor((target.positionRatio??0)*view.batchCount));
  if(sequence!==seekSequence.current)return;
  const scroll=scrollRef.current;if(!scroll){seeking.current=false;return;}
  // Batch heights change when normalized content arrives. Reconcile the actual
  // block position without the virtualizer's repeated scroll-to-index retries.
  const offset=virtual.getOffsetForIndex(index,'start');if(offset)virtual.scrollToOffset(offset[0]);
  let stable=0;
  for(let attempt=0;attempt<40&&sequence===seekSequence.current;attempt++){
   await new Promise(resolve=>setTimeout(resolve,25));
   const element=block&&scroll.querySelector<HTMLElement>(`[data-block="${CSS.escape(block.id)}"]`);
   if(!element){const location=virtual.getOffsetForIndex(index,'start');if(location)virtual.scrollToOffset(location[0]);stable=0;continue;}
   let top=element.getBoundingClientRect().top;
   if(block.kind==='text'&&target.textOffset&&same){
    const projection=rules?.length?projectText(block.text,rules):undefined;
    const offset=projection?Math.max(0,projection.offsets.findIndex(i=>i>=target.textOffset!)):target.textOffset;
    const walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT);let remaining=offset;
    for(let node=walker.nextNode();node;node=walker.nextNode()){
     const length=node.textContent?.length??0;if(remaining<length){const range=document.createRange();range.setStart(node,remaining);range.setEnd(node,remaining+1);top=range.getBoundingClientRect().top;break;}remaining-=length;
    }
   }
   const delta=top-scroll.getBoundingClientRect().top-6;
   if(Math.abs(delta)<2||scroll.scrollTop+delta>=scroll.scrollHeight-scroll.clientHeight&&scroll.scrollTop>=scroll.scrollHeight-scroll.clientHeight-2){if(++stable>=4)break;}
   else{stable=0;scroll.scrollTop+=delta;}
  }
  if(sequence!==seekSequence.current)return;seeking.current=false;
  if(block){const ratio=block.order/Math.max(1,view.blockCount-1);const next=anchorFor(block,revision,view.id,ratio);next.textOffset=same?target.textOffset??0:0;onAnchor(next,ratio);}
 }
 useEffect(()=>{if(view.batchCount&&initial.current!==revision.id+view.id){initial.current=revision.id+view.id;void seek(anchor);}},[revision.id,view.id,view.batchCount]);
 useEffect(()=>{if(jump)void seek(jump);},[jump]);
 useEffect(()=>{
  const scroller=scrollRef.current;if(!scroller)return;const element:HTMLDivElement=scroller;let timer:number|undefined;
  async function persistVisible(force=false){
   if(seeking.current||!element.isConnected)return;
   const sequence=seekSequence.current,save=++saveSequence.current,capturedAt=Date.now();
   const box=element.getBoundingClientRect();const current=[...element.querySelectorAll<HTMLElement>('[data-block]')].find(node=>{const rect=node.getBoundingClientRect();return rect.bottom>=box.top+5&&rect.top<=box.bottom;});if(!current)return;
   const index=Number(current.closest<HTMLElement>('[data-index]')?.dataset.index),id=current.dataset.block;if(!Number.isFinite(index))return;
   let displayOffset=0;const rect=current.getBoundingClientRect();const caret=document.caretRangeFromPoint(Math.max(box.left+1,rect.left+1),Math.max(box.top+5,rect.top+1));
   if(caret&&current.contains(caret.startContainer)){const prefix=document.createRange();prefix.selectNodeContents(current);prefix.setEnd(caret.startContainer,caret.startOffset);displayOffset=prefix.toString().length;}
   const batch=await db.batches.get([revision.id,view.id,index]);const block=batch?.blocks.find(item=>item.id===id);if(!block)return;
   const ratio=view.blockCount>1?block.order/(view.blockCount-1):0;const next=anchorFor(block,revision,view.id,ratio);
   if(block.kind==='text')next.textOffset=rules?.length?projectText(block.text,rules).offsets[displayOffset]??0:displayOffset;
   if(force||(!seeking.current&&sequence===seekSequence.current&&save===saveSequence.current))onAnchor(next,ratio,capturedAt);
  }
  const saveNow=()=>{if(timer)clearTimeout(timer);void persistVisible(true);};
  const handle=()=>{if(timer)clearTimeout(timer);if(!seeking.current)timer=window.setTimeout(()=>void persistVisible(),180);};
  const visibility=()=>{if(document.visibilityState==='hidden')saveNow();};
  if(checkpoint)checkpoint.current=saveNow;
  element.addEventListener('scroll',handle,{passive:true});document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',saveNow);
  return()=>{element.removeEventListener('scroll',handle);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',saveNow);if(timer)clearTimeout(timer);if(checkpoint?.current===saveNow)checkpoint.current=undefined;};
 },[revision.id,view.id,view.blockCount,onAnchor,rules,checkpoint]);
 return <div ref={scrollRef} class="reader-scroll"><div class="reading-text" style={{height:`${virtual.getTotalSize()}px`,position:'relative'}}>{virtual.getVirtualItems().map(item=><div key={item.key} data-index={item.index} ref={virtual.measureElement} style={{position:'absolute',top:0,left:0,width:'100%',transform:`translateY(${item.start}px)`}}><BatchView revisionId={revision.id} viewId={view.id} index={item.index} onZoom={onZoom} rules={rules}/></div>)}</div></div>;
}
