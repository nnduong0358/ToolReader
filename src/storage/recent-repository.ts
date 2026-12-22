import {db} from './db';
export async function markOpened(documentId:string){const now=Date.now();await db.transaction('rw',db.documents,db.recent,async()=>{await db.documents.update(documentId,{lastOpenedAt:now});await db.recent.put({documentId,lastOpenedAt:now,removed:false});});}
export async function removeRecent(documentId:string){await db.recent.update(documentId,{removed:true});}
