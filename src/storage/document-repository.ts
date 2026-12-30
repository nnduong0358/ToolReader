import {db} from './db';import {documentShelf,type DocumentRecord,type DocumentShelf} from './document-model';
import {locked} from './locks';
export function listDocuments(){return db.documents.orderBy('addedAt').reverse().toArray();}
export function duplicates(sourceHash:string){return db.documents.where('sourceHash').equals(sourceHash).toArray();}
export function getDocument(id:string){return db.documents.get(id);}
export async function saveDocument(document:DocumentRecord){await db.documents.put(document);}

export function setDocumentShelf(id:string,shelf:DocumentShelf){
 return locked(`document:${id}`,()=>db.documents.update(id,{shelf}));
}

export function assertDocumentCanBeRemoved(doc?:DocumentRecord){
 if(doc&&documentShelf(doc)==='archived')throw new Error('Hãy gỡ đánh dấu lưu trữ trước khi xóa truyện.');
}
