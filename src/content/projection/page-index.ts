import type {ContentBlock} from '../model';import type {ContentBatch,ContentView,ContentRevision} from '../revision';import type {ReplacementRule} from '../../storage/db';import {db} from '../../storage/db';import {projectText} from './text-projection';import {wordSpans} from './word-count';
export type ReaderBlock=ContentBlock&{displayOffset?:number;batchIndex?:number};
export interface PageRef {batch:number;block:number;id:string;start:number;end:number;sourceStart:number;sourceEnd:number}
export type PageIndex=PageRef[][];
export async function buildPageIndex(revision:ContentRevision,view:ContentView,wordsPerPage:number,rules:ReplacementRule[],active:()=>boolean,onProgress:(pages:PageIndex)=>void):Promise<PageIndex>{
 const pages:PageIndex=[];let current:PageRef[]=[];let count=0,hasWords=false,hasImages=false;const limit=Math.max(1,wordsPerPage);
 function flush(){if(current.length){pages.push(current);current=[];count=0;if(pages.length===1||pages.length%100===0)onProgress([...pages]);}}
 for(let index=0;index<view.batchCount&&active();index++){
  const batch=await db.batches.get([revision.id,view.id,index]);if(!batch)continue;
  for(let i=0;i<batch.blocks.length;i++){
   const block=batch.blocks[i];if(block.kind==='image'){hasImages=true;current.push({batch:index,block:i,id:block.id,start:0,end:0,sourceStart:0,sourceEnd:0});continue;}
   const projected=rules.length?projectText(block.text,rules):undefined,text=projected?.text??block.text;const words=wordSpans(text);let start=0;
   const ref=(end:number)=>({batch:index,block:i,id:block.id,start,end,sourceStart:projected?.offsets[start]??start,sourceEnd:projected?.offsets[end]??end});
   if(!words.length){current.push(ref(text.length));continue;}hasWords=true;
   for(let word=0;word<words.length;){if(count>=limit)flush();const take=Math.min(limit-count,words.length-word);const end=word+take===words.length?text.length:words[word+take].start;current.push(ref(end));count+=take;start=end;word+=take;if(word<words.length)flush();}
  }
 }
 flush();return !hasWords&&hasImages?pages.flat().map(ref=>[ref]):pages;
}
export async function loadPage(revisionId:string,viewId:string,refs:PageRef[],rules:ReplacementRule[]){const blocks:ReaderBlock[]=[];const cache=new Map<number,ContentBatch>();for(const ref of refs){let batch=cache.get(ref.batch);if(!batch){batch=await db.batches.get([revisionId,viewId,ref.batch]);if(!batch)continue;cache.set(ref.batch,batch);}const block=batch.blocks[ref.block];if(!block)continue;if(block.kind==='image'){blocks.push(block);continue;}const text=rules.length?projectText(block.text,rules).text:block.text;blocks.push({...block,displayOffset:ref.start,batchIndex:ref.batch,text:text.slice(ref.start,ref.end),runs:rules.length?undefined:block.runs?.filter(r=>r.end>ref.start&&r.start<ref.end).map(r=>({...r,start:Math.max(0,r.start-ref.start),end:Math.min(ref.end-ref.start,r.end-ref.start)}))});}return blocks;}
