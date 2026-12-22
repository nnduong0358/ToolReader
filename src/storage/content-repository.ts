import {db} from './db';import type {ContentBatch} from '../content/revision';
export async function saveBatch(batch:ContentBatch){await db.batches.put(batch);}
export function batchesFor(revisionId:string,viewId:string){return db.batches.where('[revisionId+viewId]').equals([revisionId,viewId]);}
export function loadBatch(revisionId:string,viewId:string,index:number){return db.batches.get([revisionId,viewId,index]);}
