import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { db } from '../../src/storage/db';
import { putBlob, getBlob } from '../../src/storage/blob-store';
import { createStage, abandonStage } from '../../src/storage/staging';
afterEach(async()=>{await db.delete(); await db.open();});
describe('immutable storage',()=>{it('verifies and deduplicates bytes',async()=>{const b=new Blob(['hello việt']);const a=await putBlob(b);const c=await putBlob(b);expect(a.hash).toEqual(c.hash);expect(await (await getBlob(a.hash)).text()).toBe('hello việt');expect(await db.blobs.count()).toBe(1);});it('abandons stages without publishing a document',async()=>{const stage=await createStage('job');await abandonStage(stage.id);expect((await db.stages.get(stage.id))?.state).toBe('abandoned');expect(await db.documents.count()).toBe(0);});});
