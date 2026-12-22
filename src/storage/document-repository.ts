import {db} from './db';import type {DocumentRecord} from './document-model';
export function listDocuments(){return db.documents.orderBy('addedAt').reverse().toArray();}
export function duplicates(sourceHash:string){return db.documents.where('sourceHash').equals(sourceHash).toArray();}
export function getDocument(id:string){return db.documents.get(id);}
export async function saveDocument(document:DocumentRecord){await db.documents.put(document);}
