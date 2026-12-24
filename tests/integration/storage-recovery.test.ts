import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { db } from '../../src/storage/db';
import { putBlob, getBlob } from '../../src/storage/blob-store';
import { createStage, abandonStage } from '../../src/storage/staging';
afterEach(async()=>{await db.delete(); await db.open();});
describe('immutable storage',()=>{it('verifies and deduplicates bytes',async()=>{const b=new Blob(['hello việt']);const a=await putBlob(b);const c=await putBlob(b);expect(a.hash).toEqual(c.hash);expect(await (await getBlob(a.hash)).text()).toBe('hello việt');expect(await db.blobs.count()).toBe(1);});it('abandons stages without publishing a document',async()=>{const stage=await createStage('job');await abandonStage(stage.id);expect((await db.stages.get(stage.id))?.state).toBe('abandoned');expect(await db.documents.count()).toBe(0);});});

it('cancelling a pending revision keeps the previous source and prevents stale publication',async()=>{
 const {stageRef,discardImportJob,publishRevision}=await import('../../src/storage/staging');const raw=await putBlob(new Blob(['Truyện gốc']));const stage=await createStage('pending-job');await stageRef(stage.id,raw.hash);await db.refs.put({hash:raw.hash,ownerType:'document',ownerId:'d',purpose:'source'});await db.documents.put({id:'d',sourceHash:raw.hash,format:'txt',originalFilename:'a.txt',displayName:'a',bytes:raw.byteLength,addedAt:0,lastOpenedAt:0,localState:'ready',syncEnabled:false,groupIds:[],globalDictionaryEnabled:true,activeRevisionId:'previous',pendingRevisionId:'pending'});
 await db.jobs.put({id:'pending-job',documentId:'d',inputHash:raw.hash,format:'txt',state:'parsing',progress:.3,stageId:stage.id,revisionId:'pending',adapterVersion:'1',cancelRequested:false,createdAt:0,updatedAt:0});const revision={id:'pending',documentId:'d',sourceHash:raw.hash,schemaVersion:1,adapterVersion:'1',state:'staging' as const,views:[],warnings:[],createdAt:0,toc:[],assetHashes:[]};await db.revisions.put(revision);expect(await discardImportJob('pending-job','cancelled','Đã hủy')).toBe(true);expect((await db.documents.get('d'))?.activeRevisionId).toBe('previous');expect(await(await getBlob(raw.hash)).text()).toBe('Truyện gốc');expect(await db.revisions.get('pending')).toBeUndefined();await expect(publishRevision(stage.id,revision)).rejects.toThrow();
});
