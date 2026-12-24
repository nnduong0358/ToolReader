import {useEffect,useRef,useState} from 'preact/hooks';
import type {PDFDocumentProxy,PDFPageProxy,RenderTask,TextLayer} from 'pdfjs-dist';
import type {ImageBlock} from '../../content/model';
import {getBlob} from '../../storage/blob-store';
const documents=new Map<string,{promise:Promise<PDFDocumentProxy>;refs:number;timer?:number}>();
async function acquire(hash:string){let entry=documents.get(hash);if(!entry){entry={refs:0,promise:getBlob(hash).then(async blob=>(await import('../../content/adapters/pdf/range-transport')).openPdf(blob).promise)};documents.set(hash,entry);}if(entry.timer)clearTimeout(entry.timer);entry.refs++;return entry.promise;}
function release(hash:string){const entry=documents.get(hash);if(!entry)return;if(--entry.refs===0)entry.timer=window.setTimeout(()=>{if(entry.refs===0){documents.delete(hash);void entry.promise.then(doc=>doc.destroy()).catch(()=>{});}},1000);}
export function PdfPageView({block,onZoom}:{block:ImageBlock;onZoom?:(url:string)=>void}){
 const canvas=useRef<HTMLCanvasElement>(null),text=useRef<HTMLDivElement>(null),surface=useRef<HTMLDivElement>(null);
 const [error,setError]=useState(''),[ready,setReady]=useState(false),[nearby,setNearby]=useState(false);
 const asset=block.asset.kind==='pdf-page'?block.asset:undefined;
 useEffect(()=>{const element=surface.current;if(!element)return;const observer=new IntersectionObserver(entries=>setNearby(entries.some(entry=>entry.isIntersecting)),{root:element.closest('.reader-scroll'),rootMargin:'350px'});observer.observe(element);return()=>observer.disconnect();},[]);
 useEffect(()=>{
  if(!asset||!nearby)return;let active=true;let render:RenderTask|undefined,layer:TextLayer|undefined,observer:ResizeObserver|undefined,pdfPage:PDFPageProxy|undefined;setReady(false);setError('');
  void acquire(asset.pdfBlobHash).then(async pdf=>{
   if(!active)return;const page=await pdf.getPage(asset.page);if(!active||!canvas.current||!text.current)return;pdfPage=page;
   const base=page.getViewport({scale:1});const scale=Math.min(1.75,Math.max(.5,canvas.current.clientWidth/base.width*Math.min(devicePixelRatio,1.5)),Math.sqrt(2_500_000/(base.width*base.height)));
   const viewport=page.getViewport({scale}),target=canvas.current,container=text.current;
   target.width=Math.ceil(viewport.width);target.height=Math.ceil(viewport.height);
   render=page.render({canvas:target,viewport});await render.promise;if(!active)return;setReady(true);
   await new Promise<void>(resolve=>{if('requestIdleCallback'in window)requestIdleCallback(()=>resolve(),{timeout:200});else setTimeout(resolve,50);});
   const {TextLayer}=await import('../../content/adapters/pdf/range-transport');if(!active)return;
   container.replaceChildren();container.style.setProperty('--total-scale-factor',String(scale*page.userUnit));
   container.style.setProperty('--scale-round-x','1px');container.style.setProperty('--scale-round-y','1px');
   function resize(){container.style.transform=`scale(${target.clientWidth/viewport.width})`;}
   observer=new ResizeObserver(resize);observer.observe(target);resize();
   layer=new TextLayer({textContentSource:page.streamTextContent(),container,viewport});await layer.render();
  }).catch(e=>{if(active)setError(String(e));});
  return()=>{active=false;observer?.disconnect();layer?.cancel();render?.cancel();if(render)void render.promise.catch(()=>{}).finally(()=>pdfPage?.cleanup());else pdfPage?.cleanup();text.current?.replaceChildren();if(canvas.current){canvas.current.width=1;canvas.current.height=1;}release(asset.pdfBlobHash);};
 },[asset?.pdfBlobHash,asset?.page,nearby]);
 async function zoom(){
  if(!asset||!ready)return;
  try{const pdf=await acquire(asset.pdfBlobHash);const page=await pdf.getPage(asset.page);const base=page.getViewport({scale:1});const viewport=page.getViewport({scale:Math.min(3,Math.max(1,1800/base.width),Math.sqrt(6_000_000/(base.width*base.height)))});const preview=document.createElement('canvas');preview.width=Math.ceil(viewport.width);preview.height=Math.ceil(viewport.height);await page.render({canvas:preview,viewport}).promise;const blob=await new Promise<Blob|null>(resolve=>preview.toBlob(resolve));preview.width=1;preview.height=1;if(blob){const url=URL.createObjectURL(blob);onZoom?.(url);setTimeout(()=>URL.revokeObjectURL(url),120000);}}
  catch(e){setError(String(e));}finally{release(asset.pdfBlobHash);}
 }
 return <figure class="pdf-page" aria-label={block.alt??'Trang PDF'}><div class="pdf-page-surface" ref={surface}><canvas ref={canvas} aria-label={block.alt??'Trang PDF'} style={{width:'100%',height:'auto',aspectRatio:`${asset?.viewport.width??600}/${asset?.viewport.height??800}`,cursor:'zoom-in'}} onClick={zoom}/><div class="textLayer" ref={text}/></div>{error&&<p class="notice error">{error}</p>}<button disabled={!nearby||!ready} onClick={zoom}>Phóng to trang {asset?.page}</button></figure>;
}
