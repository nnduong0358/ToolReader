import type {ContentBlock,TextBlock} from '../model';import {wordSpans} from './word-count';
export type PageSegment=ContentBlock&{segmentOffset?:number};
/** Split only between words; image exactly at a boundary stays on the preceding page. */
export function paginateBlocks(blocks:ContentBlock[],wordsPerPage:number):PageSegment[][]{
 const limit=Math.max(1,Math.floor(wordsPerPage));const pages:PageSegment[][]=[];let page:PageSegment[]=[];let count=0;let seenText=false;
 function push(){if(page.length)pages.push(page);page=[];count=0;}
 for(const block of blocks){if(block.kind==='image'){page.push(block);continue;}const words=wordSpans(block.text);if(!words.length){page.push(block);continue;}seenText=true;let start=0;for(let w=0;w<words.length;){if(count>=limit)push();const take=Math.min(limit-count,words.length-w);const final=w+take===words.length;const end=final?block.text.length:words[w+take].start;const segment:TextBlock&{segmentOffset:number}={...block,text:block.text.slice(start,end),segmentOffset:start,runs:block.runs?.filter(r=>r.end>start&&r.start<end).map(r=>({...r,start:Math.max(0,r.start-start),end:Math.min(end-start,r.end-start)}))};page.push(segment);count+=take;start=end;w+=take;if(!final)push();}}
 push();if(!seenText&&blocks.filter(b=>b.kind==='image').length>0)return blocks.map(b=>[b]);return pages;
}
