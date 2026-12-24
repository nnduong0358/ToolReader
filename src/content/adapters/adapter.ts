import type {ContentBlock} from '../model';
import type {PdfPageText} from '../revision';
import type {DocumentFormat} from '../../storage/document-model';
export interface ParseInput {file:Blob;filename:string;format:DocumentFormat;sourceHash:string;encoding?:string;companions?:{path:string;blob:Blob}[];allowRemoteImages?:boolean;convertedFormat?:'doc'|'rtf'|'odt'|'docx';derivedHash?:string}
export type BlockDraft = ContentBlock extends infer B ? B extends ContentBlock ? Omit<B,'id'|'order'> : never : never;
export interface AdapterSink {block(viewId:string,block:BlockDraft):Promise<void>;chapter?(viewId:string,label:string,level:number):void;asset(blob:Blob,sourceRef?:string):Promise<string>;warning(message:string):void;progress(ratio:number):void;view(viewId:string,mode:'reflow'|'fixed',capabilities:{text:boolean;reflow:boolean;search:boolean},pageCount?:number):void;pdfText(text:Omit<PdfPageText,'revisionId'>):Promise<void>;setEncoding(encoding:string):void}
export interface DocumentAdapter {parse(input:ParseInput,sink:AdapterSink):Promise<void>}
