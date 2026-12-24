import type { ContentBlock } from './model';
import type { ReadingAnchor, SourceLocator } from './locators';
export const SCHEMA_VERSION=1;
export interface ContentView {id:string;revisionId:string;mode:'reflow'|'fixed';status:'complete'|'partial'|'unavailable';blockCount:number;batchCount:number;capabilities:{text:boolean;reflow:boolean;search:boolean};pageCount?:number;textLayer?:boolean;warnings:string[]}
export interface ContentRevision {id:string;documentId:string;sourceHash:string;companionManifestHash?:string;schemaVersion:number;adapterVersion:string;encodingProfile?:string;derivedRepresentationHashes?:string[];state:'staging'|'ready'|'failed';views:ContentView[];warnings:string[];manifestHash?:string;createdAt:number;toc:TableOfContentsEntry[];tocVersion?:number;assetHashes:string[]}
export interface ContentBatch {revisionId:string;viewId:string;index:number;startOrder:number;endOrder:number;blockCount:number;sourceRange:{start:SourceLocator;end:SourceLocator};textLength:number;blocks:ContentBlock[]}
export interface TableOfContentsEntry {id:string;revisionId:string;label:string;level:number;order:number;parentId?:string;targetAnchor:ReadingAnchor;origin:'authored'|'detected'}
export interface PdfPageText {revisionId:string;viewId:string;page:number;items:{text:string;rect:[number,number,number,number];rotation:number;sourceOrdinal:number}[];readingOrderStatus:'reliable'|'uncertain';textMap?:unknown}
