import { validateBlock, type ContentBlock } from '../model';
import type { ContentBatch } from '../revision';
export const BATCH_TARGET=128*1024;
const BATCH_MAX=1024*1024;
export function makeBatch(revisionId:string,viewId:string,index:number,blocks:ContentBlock[]):ContentBatch {
  if(!blocks.length)throw new Error('Lô nội dung trống');
  blocks.forEach(validateBlock);
  for(let i=1;i<blocks.length;i++)if(blocks[i].order!==blocks[i-1].order+1)throw new Error('Thứ tự block không liên tục');
  if(new Blob([JSON.stringify(blocks)]).size>BATCH_MAX)throw new Error('Lô nội dung quá lớn');
  return {revisionId,viewId,index,startOrder:blocks[0].order,endOrder:blocks.at(-1)!.order,blockCount:blocks.length,sourceRange:{start:blocks[0].source,end:blocks.at(-1)!.source},textLength:blocks.reduce((n,b)=>n+(b.kind==='text'?b.text.length:0),0),blocks};
}
export function makeBatches(revisionId:string,viewId:string,blocks:ContentBlock[]):ContentBatch[]{const result:ContentBatch[]=[];let pending:ContentBlock[]=[];let length=0;for(const block of blocks){const bytes=new Blob([JSON.stringify(block)]).size;if(pending.length&&(length+bytes>BATCH_TARGET||pending.length>=128)){result.push(makeBatch(revisionId,viewId,result.length,pending));pending=[];length=0;}pending.push(block);length+=bytes;}if(pending.length)result.push(makeBatch(revisionId,viewId,result.length,pending));return result;}
