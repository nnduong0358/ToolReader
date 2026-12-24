import type { SourceLocator } from '../locators';
export interface SourceMap {revisionId:string;blockId:string;ranges:{decodedStart:number;decodedEnd:number;sourceLocator:SourceLocator;sourceOffsets?:number[]}[]}
export interface MappedText {text:string;offsets:number[]}
export function normalizeWithOffsets(input:string,fold=false):MappedText {
  const normalized=fold?input.normalize('NFC').toLocaleLowerCase('vi'):input.normalize('NFC');
  if(normalized.length===input.length&&input===input.normalize('NFC')&&(!fold||!/[İ\u0130]/u.test(input)))return {text:normalized,offsets:Array.from({length:input.length+1},(_,i)=>i)};
  const parts=new Intl.Segmenter('vi',{granularity:'grapheme'}).segment(input);let text='';const offsets:number[]=[];
  for(const {segment,index} of parts){const normalized=fold?segment.normalize('NFC').toLocaleLowerCase('vi'):segment.normalize('NFC');text+=normalized;for(let i=0;i<normalized.length;i++) offsets.push(index);}
  offsets.push(input.length);return {text,offsets};
}
