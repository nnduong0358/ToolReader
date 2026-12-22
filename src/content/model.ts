import { validateLocator, type SourceLocator } from './locators';
export type BlockBase = {id:string;order:number;source:SourceLocator;groupId?:string;chapterId?:string;layout?:{flow:'inline'|'block';align?:'start'|'center'|'end'}};
export type TextRun = {start:number;end:number;bold?:boolean;italic?:boolean;underline?:boolean;href?:string};
export type TextBlock = BlockBase & {kind:'text';role:'paragraph'|'heading'|'list-item'|'table-cell'|'quote'|'preformatted'|'note'|'caption'|'separator';text:string;runs?:TextRun[];headingLevel?:number;paragraphPart?:'start'|'middle'|'end'|'whole';tableCell?:{row:number;column:number;rowSpan?:number;columnSpan?:number};sourceMapRef?:string};
export type ImageAsset = {kind:'stored';hash:string;renditionHash?:string}|{kind:'pdf-page';pdfBlobHash:string;page:number;viewport:{width:number;height:number;rotation:number}}|{kind:'missing';originalReference:string;reason:string};
export type ImageBlock = BlockBase & {kind:'image';asset:ImageAsset;alt?:string;width?:number;height?:number;sourceRect?:[number,number,number,number];status:'ready'|'unavailable'};
export type ContentBlock = TextBlock | ImageBlock;
export function isHash(value:unknown):value is string {return typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);}
export function safeHref(value:string):string|undefined {
  if(value.startsWith('#')) return value;
  try {const u=new URL(value);if(u.protocol==='https:'||u.protocol==='http:'||u.protocol==='mailto:')return u.href;}catch{/* relative links are handled by source navigation */}
  return undefined;
}
export function validateBlock(block:ContentBlock):void {
  if(!block.id||!Number.isSafeInteger(block.order)||block.order<0)throw new Error('Thứ tự nội dung không hợp lệ');
  validateLocator(block.source);
  if(block.kind==='text'){
    if(typeof block.text!=='string')throw new Error('Văn bản không hợp lệ');
    if(block.headingLevel!==undefined&&(!Number.isInteger(block.headingLevel)||block.headingLevel<1||block.headingLevel>6))throw new Error('Cấp tiêu đề không hợp lệ');
    for(const r of block.runs??[])if(!Number.isInteger(r.start)||!Number.isInteger(r.end)||r.start<0||r.end<r.start||r.end>block.text.length)throw new Error('Định dạng chữ không hợp lệ');
  }else if(block.kind==='image'){
    if(block.asset.kind==='stored'&&!isHash(block.asset.hash))throw new Error('Ảnh không có hash hợp lệ');
    if(block.asset.kind==='pdf-page'&&(!isHash(block.asset.pdfBlobHash)||block.asset.page<1||!Number.isInteger(block.asset.page)))throw new Error('Trang PDF không hợp lệ');
    if(block.asset.kind==='missing'&&block.status!=='unavailable')throw new Error('Ảnh thiếu chưa được báo');
  }else throw new Error('Kiểu nội dung không hỗ trợ');
}
