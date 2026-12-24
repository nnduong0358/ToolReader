import type {Page} from '@playwright/test';

export async function openReaderControls(page:Page){
 if(!await page.getByRole('button',{name:'Ẩn điều khiển đọc'}).isVisible()){
  await page.getByRole('button',{name:'Mở điều khiển đọc'}).click();
 }
}

export async function selectReaderText(page:Page,phrase:string){
 const block=page.locator('.reading-text [data-block]').filter({hasText:phrase}).first();
 await block.evaluate((element,phrase)=>{
  const walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT);
  for(let node=walker.nextNode();node;node=walker.nextNode()){
   const start=node.textContent?.indexOf(phrase)??-1;
   if(start<0)continue;
   const range=document.createRange();
   range.setStart(node,start);
   range.setEnd(node,start+phrase.length);
   const scroll=element.closest('.reader-scroll');
   if(scroll){
    const bounds=scroll.getBoundingClientRect();
    const rect=range.getBoundingClientRect();
    if(rect.top<bounds.top||rect.bottom>bounds.bottom)scroll.scrollTop+=rect.top-bounds.top-bounds.height/4;
   }
   const selection=window.getSelection();
   selection?.removeAllRanges();
   selection?.addRange(range);
   return;
  }
  throw new Error(`Text to select was not found: ${phrase}`);
 },phrase);
}
