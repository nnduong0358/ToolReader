import type {ParseInput} from '../content/adapters/adapter';
import type {ContentBatch,ContentView,PdfPageText,TableOfContentsEntry} from '../content/revision';
export const PROTOCOL_VERSION=1;
export type ImportRequest={type:'start';jobId:string;revisionId:string;input:ParseInput}|{type:'ack';sequence:number};
export type ImportMessage={type:'batch';sequence:number;batch:ContentBatch}|{type:'asset';sequence:number;hash:string;blob:Blob;sourceRef?:string}|{type:'pdfText';sequence:number;text:PdfPageText}|{type:'progress';ratio:number}|{type:'view';view:ContentView}|{type:'done';views:ContentView[];toc:TableOfContentsEntry[];warnings:string[];encoding?:string;assetHashes:string[]}|{type:'error';error:string;code?:string};
