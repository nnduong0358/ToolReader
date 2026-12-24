import {db} from '../storage/db';
import {locked} from '../storage/locks';
import {isChapterHeading, TXT_TOC_VERSION} from './normalize/toc';

export async function refreshTxtToc(revisionId:string){
 await locked(`txt-toc:${revisionId}`,async()=>{
  const revision=await db.revisions.get(revisionId);
  if(revision?.state!=='ready'||(revision.tocVersion??0)>=TXT_TOC_VERSION)return;
  const view=revision.views.find(item=>item.mode==='reflow'&&item.status!=='unavailable');
  if(!view)return;

  const toc=[...revision.toc];
  const key=(blockId:string|undefined,offset:number)=>`${blockId}:${offset}`;
  const known=new Set(toc.filter(item=>item.targetAnchor.viewId===view.id)
   .map(({targetAnchor})=>key(targetAnchor.blockId,targetAnchor.textOffset??0)));
  for(let index=0;index<view.batchCount;index++){
   const batch=await db.batches.get([revisionId,view.id,index]);
   if(!batch)throw Error('Thiếu nội dung TXT để cập nhật mục lục.');
   for(const block of batch.blocks){
    if(block.kind!=='text')continue;
    let offset=0;
    for(const line of block.text.split('\n')){
     // A line continued from an oversized paragraph is not a new heading.
     const continuation=offset===0&&(block.paragraphPart==='middle'||block.paragraphPart==='end');
     if(!continuation&&isChapterHeading(line)&&!known.has(key(block.id,offset))){
      toc.push({
       id:`${view.id}-detected-chapter-${block.order}-${offset}`,
       revisionId,label:line.trim(),level:1,order:block.order,origin:'detected',
       targetAnchor:{
        sourceHash:revision.sourceHash,revisionId,viewId:view.id,blockId:block.id,
        sourceLocator:block.source,textOffset:offset,affinity:'before',
        quoteAfter:block.text.slice(offset,offset+100),
        positionRatio:block.order/Math.max(1,view.blockCount-1),
       },
      });
     }
     offset+=line.length+1;
    }
   }
  }
  toc.sort((a,b)=>a.order-b.order||(a.targetAnchor.textOffset??0)-(b.targetAnchor.textOffset??0));
  await db.revisions.update(revisionId,{toc,tocVersion:TXT_TOC_VERSION});
 });
}
