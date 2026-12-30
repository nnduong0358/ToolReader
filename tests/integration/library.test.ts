import 'fake-indexeddb/auto';import {it,expect,afterEach} from 'vitest';import {db} from '../../src/storage/db';import {createGroup,assignGroup,removeGroup} from '../../src/storage/groups-repository';import {filterDocuments} from '../../src/features/library/library-query';
import {documentShelf} from '../../src/storage/document-model';
import {setDocumentShelf} from '../../src/storage/document-repository';
import {removeDocument} from '../../src/storage/library-removal';
import {trashDriveDocument} from '../../src/sync/document-sync';
afterEach(async()=>{await db.delete();await db.open();});
it('groups do not delete documents',async()=>{await db.documents.put({id:'d1',sourceHash:'a'.repeat(64),format:'txt',originalFilename:'a.txt',displayName:'Truyện 1',bytes:10,addedAt:1,lastOpenedAt:0,localState:'ready',syncEnabled:false,groupIds:[],globalDictionaryEnabled:true});const group=await createGroup('Tiên hiệp');await assignGroup('d1',group,true);expect((await db.documents.get('d1'))?.groupIds).toEqual([group]);await removeGroup(group);expect((await db.documents.get('d1'))?.groupIds).toEqual([]);expect(await db.documents.count()).toBe(1);});
it('filters and sorts a 100-document library',async()=>{
 const docs=Array.from({length:100},(_,i)=>({id:`d${i}`,sourceHash:i.toString(16).padStart(64,'0'),format:i%2?'txt' as const:'docx' as const,originalFilename:`truyen-${i}.txt`,displayName:`Truyện ${String(i).padStart(3,'0')}`,bytes:100,addedAt:i,lastOpenedAt:100-i,localState:'ready' as const,syncEnabled:false,groupIds:i%2?['g']:[],globalDictionaryEnabled:true}));await db.documents.bulkPut(docs);
 const loaded=await db.documents.toArray();const filters={query:'Truyện',format:'txt',group:'g',status:'all',sort:'added' as const};const results=filterDocuments(loaded,[],filters);expect(results).toHaveLength(50);expect(results[0].id).toBe('d99');expect(filterDocuments(loaded,[],{...filters,query:'TRUYỆN 009',sort:'name'}).map(doc=>doc.id)).toEqual(['d9']);expect(filterDocuments(loaded,[],{...filters,group:'none'})).toHaveLength(0);
});


it('honors legacy read marks and guards both local and Drive removal for archived stories',async()=>{
 const doc={id:'marked',sourceHash:'a'.repeat(64),format:'txt' as const,originalFilename:'a.txt',
  displayName:'Truyện A',bytes:10,addedAt:1,lastOpenedAt:0,localState:'ready' as const,
  syncEnabled:false,groupIds:[],globalDictionaryEnabled:true,markedRead:true};
 await db.documents.put(doc);
 expect(documentShelf(doc)).toBe('read');
 await setDocumentShelf(doc.id,'archived');
 await expect(removeDocument(doc.id)).rejects.toThrow('gỡ đánh dấu lưu trữ');
 await expect(removeDocument(doc.id,true)).rejects.toThrow('gỡ đánh dấu lưu trữ');
 await expect(trashDriveDocument('account',doc.id)).rejects.toThrow('gỡ đánh dấu lưu trữ');
 expect((await db.documents.get(doc.id))?.localState).toBe('ready');
 await setDocumentShelf(doc.id,'main');
 expect(documentShelf((await db.documents.get(doc.id))!)).toBe('main');
 await removeDocument(doc.id);
 expect(await db.documents.get(doc.id)).toBeUndefined();
});
