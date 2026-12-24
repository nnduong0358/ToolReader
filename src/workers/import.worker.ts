import {loadAdapter} from '../content/adapters/registry';
import {makeBatch,BATCH_TARGET} from '../content/normalize/normalizer';
import type {ContentBlock} from '../content/model';import {imageDimensions,type ImageDimensions} from '../content/image-dimensions';
import type {ContentView,TableOfContentsEntry} from '../content/revision';
import type {AdapterSink} from '../content/adapters/adapter';
import type {ImportMessage,ImportRequest} from './import-protocol';
import {sha256} from '@noble/hashes/sha256';import {bytesToHex} from '@noble/hashes/utils';
import {ContentError,errorMessage} from '../content/errors';
const acknowledgements=new Map<number,()=>void>();let sequence=0;
function send(message:ImportMessage){self.postMessage(message);}
function sendAwait(message:ImportMessage&{sequence:number}){return new Promise<void>(resolve=>{acknowledgements.set(message.sequence,resolve);send(message);});}
self.onmessage=(event:MessageEvent<ImportRequest>)=>{const request=event.data;if(request.type==='ack'){acknowledgements.get(request.sequence)?.();acknowledgements.delete(request.sequence);return;}void run(request);};
async function blobHash(blob:Blob){const h=sha256.create();const r=blob.stream().getReader();while(true){const chunk=await r.read();if(chunk.done)break;h.update(chunk.value);}return bytesToHex(h.digest());}
async function run(request:Extract<ImportRequest,{type:'start'}>){
 const {input,revisionId}=request;const views=new Map<string,ContentView>();const queues=new Map<string,ContentBlock[]>();const sizes=new Map<string,number>();const imageCounts=new Map<string,number>();const toc:TableOfContentsEntry[]=[];const pendingChapters=new Map<string,{label:string;level:number}[]>();const warnings:string[]=[];const assetHashes=new Set<string>();const dimensions=new Map<string,ImageDimensions>();let encoding:string|undefined;
 function view(viewId:string,mode:'reflow'|'fixed',capabilities:ContentView['capabilities'],pageCount?:number){const v:ContentView={id:viewId,revisionId,mode,status:'complete',blockCount:0,batchCount:0,capabilities,pageCount,warnings:[]};views.set(viewId,v);send({type:'view',view:v});}
 async function flush(viewId:string){const queue=queues.get(viewId)??[];if(!queue.length)return;const v=views.get(viewId)!;const batch=makeBatch(revisionId,viewId,v.batchCount,queue);await sendAwait({type:'batch',sequence:++sequence,batch});v.batchCount++;queues.set(viewId,[]);sizes.set(viewId,0);imageCounts.set(viewId,0);}
 const sink:AdapterSink={view,chapter(viewId,label,level){const items=pendingChapters.get(viewId)??[];items.push({label,level});pendingChapters.set(viewId,items);},async block(viewId,draft){if(!views.has(viewId))view(viewId,'reflow',{text:true,reflow:true,search:true});const v=views.get(viewId)!;const order=v.blockCount++;const block={...draft,id:`${viewId}-${order}`,order} as ContentBlock;if(block.kind==='image'&&block.asset.kind==='stored'){const size=dimensions.get(block.asset.hash);if(size){block.width??=size.width;block.height??=size.height;}}let q=queues.get(viewId)??[];const bytes=new Blob([JSON.stringify(block)]).size;if(q.length&&((sizes.get(viewId)??0)+bytes>BATCH_TARGET||q.length>=128||(block.kind==='image'&&(imageCounts.get(viewId)??0)>=(block.asset.kind==='pdf-page'?2:6)))){await flush(viewId);q=[];}q.push(block);queues.set(viewId,q);sizes.set(viewId,(sizes.get(viewId)??0)+bytes);if(block.kind==='image')imageCounts.set(viewId,(imageCounts.get(viewId)??0)+1);
 const authored=pendingChapters.get(viewId)??[];
 const headings=authored.length?authored:block.kind==='text'&&block.role==='heading'&&block.text.trim()?[{label:block.text.trim(),level:block.headingLevel??1}]:[];
 headings.forEach((heading,index)=>toc.push({id:`${viewId}-chapter-${order}-${index}`,revisionId,...heading,order,origin:authored.length?'authored':'detected',targetAnchor:{sourceHash:input.sourceHash,revisionId,viewId,blockId:block.id,sourceLocator:block.source,affinity:'before'}}));
 pendingChapters.delete(viewId);
 // Publish initial partial viewport without waiting for the entire book.
 if(order===7||(order===0&&block.kind==='image'&&block.asset.kind==='pdf-page'))await flush(viewId);
 },async asset(blob,sourceRef){const hash=await blobHash(blob);if(!assetHashes.has(hash)){if(blob.type.startsWith('image/')){const size=await imageDimensions(blob);if(size)dimensions.set(hash,size);}await sendAwait({type:'asset',sequence:++sequence,hash,blob,sourceRef});assetHashes.add(hash);}return hash;},warning(message){warnings.push(message);},progress(ratio){send({type:'progress',ratio:Math.min(0.99,Math.max(0,ratio))});},async pdfText(text){await sendAwait({type:'pdfText',sequence:++sequence,text:{...text,revisionId}});},setEncoding(value){encoding=value;}};
 try{const adapter=await loadAdapter(input.format);await adapter.parse(input,sink);for(const id of views.keys())await flush(id);if(!views.size||![...views.values()].some(v=>v.blockCount))throw new ContentError('INVALID_FILE','Không tìm thấy nội dung có thể đọc.');send({type:'done',views:[...views.values()],toc,warnings,encoding,assetHashes:[...assetHashes]});}catch(err){send({type:'error',error:errorMessage(err),code:err instanceof ContentError?err.code:undefined});}
}
