import 'fake-indexeddb/auto';
import {it,expect,afterEach} from 'vitest';
import {db} from '../../src/storage/db';
import type {ContentBlock} from '../../src/content/model';
import type {ContentRevision} from '../../src/content/revision';
import {makeBatch} from '../../src/content/normalize/normalizer';
import {TXT_TOC_VERSION} from '../../src/content/normalize/toc';
import {refreshTxtToc} from '../../src/content/refresh-txt-toc';

afterEach(async()=>{await db.delete();await db.open();});

it('repairs old grouped TXT chapter headings and preserves existing chapter anchors',async()=>{
 const revisionId='revision';
 const viewId='reflow';
 const oldText='Lời mở đầu\n  Thứ 01 chương: Rời núi\nDiệp Phàm đọc truyện.\nThứ 99 chương: Gặp lại';
 const first:ContentBlock={
  kind:'text',id:'reflow-0',order:0,text:oldText,role:'paragraph',
  source:{kind:'txt',byteStart:0,byteEnd:135,decodedStart:0},
 };
 const known:ContentBlock={
  kind:'text',id:'reflow-1',order:1,text:'Chương 100:: Biến hóa',role:'heading',headingLevel:1,
  source:{kind:'txt',byteStart:135,byteEnd:170,decodedStart:oldText.length+1},
 };
 const sourceHash='a'.repeat(64);
 const revision:ContentRevision={
  id:revisionId,documentId:'document',sourceHash,schemaVersion:1,adapterVersion:'1',
  state:'ready',warnings:[],assetHashes:[],createdAt:0,
  views:[{id:viewId,revisionId,mode:'reflow',status:'complete',batchCount:2,blockCount:2,
   capabilities:{text:true,reflow:true,search:true},warnings:[]}],
  toc:[{id:'existing-chapter',revisionId,label:known.text,level:1,order:1,origin:'detected',
   targetAnchor:{sourceHash,revisionId,viewId,blockId:known.id,sourceLocator:known.source,affinity:'before'}}],
 };
 await db.revisions.put(revision);
 const batch=makeBatch(revisionId,viewId,0,[first]);
 await db.batches.bulkPut([batch,makeBatch(revisionId,viewId,1,[known])]);

 await Promise.all([refreshTxtToc(revisionId),refreshTxtToc(revisionId)]);
 const updated=await db.revisions.get(revisionId);
 expect(updated?.tocVersion).toBe(TXT_TOC_VERSION);
 expect(updated?.toc.map(item=>item.label)).toEqual(['Thứ 01 chương: Rời núi','Thứ 99 chương: Gặp lại',known.text]);
 expect(updated?.toc.slice(0,2).map(item=>[item.targetAnchor.blockId,item.targetAnchor.textOffset])).toEqual([
  [first.id,oldText.indexOf('  Thứ 01')],[first.id,oldText.indexOf('Thứ 99')],
 ]);
 expect(updated?.toc[2]).toEqual(revision.toc[0]);
 expect(await db.batches.get([revisionId,viewId,0])).toEqual(batch);
});
