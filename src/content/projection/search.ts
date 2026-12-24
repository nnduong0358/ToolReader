import type {ReadingAnchor} from '../locators';
import type {ReplacementRule} from '../../storage/db';
export const SEARCH_WINDOW_SIZE=100;
export interface SearchQuery {revisionId:string;viewId:string;sourceHash:string;batchCount:number;blockCount:number;query:string;rules:ReplacementRule[]}
export interface SearchHit {anchor:ReadingAnchor;snippet:string}
export type SearchRequest={type:'start';query:SearchQuery}|{type:'window';start:number};
export type SearchResponse={type:'progress';count:number;hits:SearchHit[]}|{type:'done';count:number;hits:SearchHit[]}|{type:'window';start:number;hits:SearchHit[]}|{type:'error';message:string};
