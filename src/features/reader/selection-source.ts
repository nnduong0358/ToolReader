import {db,type ReplacementRule} from '../../storage/db';
import {projectText} from '../../content/projection/text-projection';

export interface ReaderSelection {text:string;blockId?:string;batchIndex?:number;start?:number;end?:number}
function offsetWithin(element:HTMLElement,node:Node,offset:number){const range=document.createRange();range.selectNodeContents(element);range.setEnd(node,offset);return range.toString().length;}
export function captureSelection(selection:Selection|null):ReaderSelection|undefined{
 if(!selection?.rangeCount||selection.isCollapsed)return;
 const range=selection.getRangeAt(0);
 const startElement=range.startContainer instanceof Element?range.startContainer:range.startContainer.parentElement;
 const endElement=range.endContainer instanceof Element?range.endContainer:range.endContainer.parentElement;
 const reader=startElement?.closest('.reading-text');
 if(!reader||reader!==endElement?.closest('.reading-text'))return;
 const text=selection.toString().trim().slice(0,500);if(!text)return;
 const begin=startElement?.closest<HTMLElement>('[data-block]');
 const end=endElement?.closest<HTMLElement>('[data-block]');
 if(!begin||begin!==end)return {text};
 const batchIndex=Number(begin.dataset.batchIndex??begin.closest<HTMLElement>('[data-index]')?.dataset.index);if(!Number.isSafeInteger(batchIndex))return {text};
 const displayOffset=Number(begin.dataset.displayOffset??0);
 return {text,blockId:begin.dataset.block,batchIndex,start:displayOffset+offsetWithin(begin,range.startContainer,range.startOffset),end:displayOffset+offsetWithin(begin,range.endContainer,range.endOffset)};
}
export async function sourceSelection(selection:ReaderSelection|undefined,revisionId:string|undefined,viewId:string|undefined,rules:ReplacementRule[]){
 if(!selection||!rules.length||!revisionId||!viewId||selection.batchIndex===undefined||selection.start===undefined||selection.end===undefined)return selection?.text??'';
 const batch=await db.batches.get([revisionId,viewId,selection.batchIndex]);const block=batch?.blocks.find(item=>item.id===selection.blockId);if(block?.kind!=='text')return selection.text;
 const projected=projectText(block.text,rules);const start=projected.offsets[selection.start],end=projected.offsets[selection.end];if(start===undefined||end===undefined||end<=start)return selection.text;
 return block.text.slice(start,end).trim().slice(0,500)||selection.text;
}
