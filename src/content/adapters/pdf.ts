import {OPS} from 'pdfjs-dist';import {openPdf} from './pdf/range-transport';import type {DocumentAdapter,BlockDraft} from './adapter';import {isChapterHeading} from '../normalize/toc';
export const pdfAdapter:DocumentAdapter={async parse(input,sink){const task=openPdf(input.file);try{const pdf=await task.promise;sink.view('fixed','fixed',{text:true,reflow:false,search:true},pdf.numPages);sink.view('reflow','reflow',{text:true,reflow:true,search:true},pdf.numPages);
  for(let number=1;number<=pdf.numPages;number++){const page=await pdf.getPage(number),viewport=page.getViewport({scale:1});const pageBlock:BlockDraft={kind:'image',source:{kind:'pdf',page:number},asset:{kind:'pdf-page',pdfBlobHash:input.sourceHash,page:number,viewport:{width:viewport.width,height:viewport.height,rotation:viewport.rotation}},status:'ready',width:viewport.width,height:viewport.height,alt:`Trang ${number}`};await sink.block('fixed',pageBlock);
    const content=await page.getTextContent();const items=content.items.filter((item):item is Extract<typeof item,{str:string}>=>'str'in item&&!!item.str.trim());const entries=items.map((item,index)=>({text:item.str,rect:[item.transform[4],item.transform[5],item.transform[4]+item.width,item.transform[5]+item.height] as [number,number,number,number],rotation:0,sourceOrdinal:index}));
    await sink.pdfText({viewId:'fixed',page:number,items:entries,readingOrderStatus:'uncertain'});
    // A large gap or reversed text geometry cannot reliably be reflowed. Keep
    // those pages intact without decoding all embedded pixel resources during import.
    let reliable=entries.length>0&&viewport.rotation===0;
    for(let i=1;i<entries.length;i++){const gap=entries[i-1].rect[1]-entries[i].rect[1];if(gap< -30||gap>viewport.height*.2)reliable=false;}
    if(reliable){const operators=await page.getOperatorList();const complex=operators.fnArray.some(op=>[OPS.paintImageXObject,OPS.paintInlineImageXObject,OPS.paintImageMaskXObject,OPS.paintFormXObjectBegin,OPS.constructPath,OPS.paintImageXObjectRepeat,OPS.paintInlineImageXObjectGroup].includes(op));reliable=!complex;}
    if(!reliable){await sink.block('reflow',pageBlock);sink.warning(`Trang ${number} giữ bố cục PDF gốc để bảo toàn chữ và hình ảnh.`);}else{
      let line='';let y=NaN;let offset=0;async function flush(){if(!line)return;await sink.block('reflow',{kind:'text',role:isChapterHeading(line)?'heading':'paragraph',text:line,headingLevel:isChapterHeading(line)?1:undefined,source:{kind:'pdf',page:number,itemStart:offset++}});line='';}
      for(const entry of entries){if(Number.isFinite(y)&&Math.abs(entry.rect[1]-y)>5)await flush();line+=(line?' ':'')+entry.text;y=entry.rect[1];}await flush();}
    page.cleanup();sink.progress(number/pdf.numPages);
  }
 }finally{await task.destroy();}}};
