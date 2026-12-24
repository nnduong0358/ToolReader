import {db} from '../storage/db';
import {findMatches} from '../content/projection/offset-map';
import {projectText} from '../content/projection/text-projection';
import type {ContentBlock} from '../content/model';
import {SEARCH_WINDOW_SIZE,type SearchHit,type SearchQuery,type SearchRequest,type SearchResponse} from '../content/projection/search';

let query:SearchQuery|undefined;
let counts:{batch:number;start:number;count:number}[]=[];
function send(message:SearchResponse){self.postMessage(message);}
function makeHit(block:ContentBlock,text:string,start:number,end:number,sourceOffset:number,request:SearchQuery):SearchHit{
 return {anchor:{sourceHash:request.sourceHash,revisionId:request.revisionId,viewId:request.viewId,blockId:block.id,sourceLocator:block.source,textOffset:sourceOffset,affinity:'before',positionRatio:block.order/Math.max(1,request.blockCount-1)},snippet:text.slice(Math.max(0,start-35),Math.min(text.length,end+55))};
}
async function scanBatch(index:number,request:SearchQuery,offset:number,limit:number){
 const batch=await db.batches.get([request.revisionId,request.viewId,index]);let count=0;const hits:SearchHit[]=[];
 for(const block of batch?.blocks??[]){
  let text:string,sourceOffsets:number[]|undefined;
  if(block.kind==='text'){const projected=request.rules.length?projectText(block.text,request.rules):undefined;text=projected?.text??block.text;sourceOffsets=projected?.offsets;}
  else if(block.asset.kind==='pdf-page'){const page=await db.pdfText.get([request.revisionId,'fixed',block.asset.page]);text=page?.items.map(item=>item.text).join(' ')??'';}
  else continue;
  for(const match of findMatches(text,request.query)){
   if(count>=offset&&hits.length<limit)hits.push(makeHit(block,text,match.start,match.end,block.kind==='text'?(sourceOffsets?.[match.start]??match.start):0,request));count++;
  }
 }
 return {count,hits};
}
async function scan(request:SearchQuery){
 query=request;counts=[];let total=0;const first:SearchHit[]=[];
 for(let batch=0;batch<request.batchCount;batch++){
  const result=await scanBatch(batch,request,0,SEARCH_WINDOW_SIZE-first.length);
  if(result.count){counts.push({batch,start:total,count:result.count});total+=result.count;first.push(...result.hits);}
  if(batch===0||batch%8===7)send({type:'progress',count:total,hits:first});
 }
 send({type:'done',count:total,hits:first});
}
async function scanWindow(start:number){
 if(!query)return;const request=query;const hits:SearchHit[]=[];
 for(const entry of counts){if(entry.start+entry.count<=start)continue;if(entry.start>=start+SEARCH_WINDOW_SIZE||hits.length>=SEARCH_WINDOW_SIZE)break;const result=await scanBatch(entry.batch,request,Math.max(0,start-entry.start),SEARCH_WINDOW_SIZE-hits.length);hits.push(...result.hits);}
 send({type:'window',start,hits});
}
self.onmessage=(event:MessageEvent<SearchRequest>)=>{const request=event.data;void(request.type==='start'?scan(request.query):scanWindow(request.start)).catch(error=>send({type:'error',message:error instanceof Error?error.message:String(error)}));};
