export type XmlLocator = {kind:'xml';part:string;path:string;charStart?:number;charEnd?:number};
export type PdfLocator = {kind:'pdf';page:number;rect?:[number,number,number,number];itemStart?:number;itemEnd?:number};
export type SourceLocator = {kind:'txt';byteStart:number;byteEnd:number;decodedStart:number}|XmlLocator|PdfLocator|{kind:'markup';resourcePath:string;nodePath:string;charStart?:number;charEnd?:number}|{kind:'converted';originalFormat:'doc'|'docx'|'rtf'|'odt';derivedHash:string;locator:XmlLocator|PdfLocator}|{kind:'ebook';section:string;path:string;charStart?:number;charEnd?:number};
export interface ReadingAnchor {sourceHash:string;revisionId:string;viewId:string;blockId?:string;sourceLocator:SourceLocator;textOffset?:number;affinity:'before'|'after';quoteBefore?:string;quoteAfter?:string;positionRatio?:number}
export function validateLocator(locator: SourceLocator): void {
  if (!locator || typeof locator.kind !== 'string') throw new Error('Vị trí nội dung không hợp lệ');
  if(locator.kind==='txt' && (!Number.isSafeInteger(locator.byteStart)||!Number.isSafeInteger(locator.byteEnd)||locator.byteStart<0||locator.byteEnd<locator.byteStart||!Number.isSafeInteger(locator.decodedStart)||locator.decodedStart<0)) throw new Error('Vị trí byte không hợp lệ');
  if(locator.kind==='pdf' && (!Number.isInteger(locator.page)||locator.page<1||locator.rect?.some(n=>!Number.isFinite(n)))) throw new Error('Vị trí PDF không hợp lệ');
  if(locator.kind==='converted') validateLocator(locator.locator);
}
export function locatorKey(locator: SourceLocator):string {return JSON.stringify(locator);}
