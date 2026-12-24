import 'fake-indexeddb/auto';
import {it,expect,afterEach} from 'vitest';
import {db} from '../../src/storage/db';
import {makeBatch} from '../../src/content/normalize/normalizer';
import type {ContentBlock} from '../../src/content/model';
import type {ContentRevision,ContentView} from '../../src/content/revision';
import {buildPageIndex,loadPage} from '../../src/content/projection/page-index';
afterEach(async()=>{await db.delete();await db.open();});
const source={kind:'markup' as const,resourcePath:'pages.html',nodePath:'0'};
const image=(order:number):ContentBlock=>({kind:'image',order,id:`page-${order}`,source,status:'ready',asset:{kind:'stored',hash:'a'.repeat(64)}});
function setup(blocks:ContentBlock[]){const view:ContentView={id:'reflow',revisionId:'r',mode:'reflow',status:'complete',blockCount:blocks.length,batchCount:1,capabilities:{text:true,reflow:true,search:true},warnings:[]};const revision:ContentRevision={id:'r',documentId:'d',sourceHash:'a'.repeat(64),schemaVersion:1,adapterVersion:'1',state:'ready',views:[view],warnings:[],createdAt:0,toc:[],assetHashes:[]};return {view,revision};}
it('creates one page per image for an image-only document',async()=>{const blocks=[image(0),image(1),image(2)];const {revision,view}=setup(blocks);await db.batches.put(makeBatch('r','reflow',0,blocks));const pages=await buildPageIndex(revision,view,500,[],()=>true,()=>{});expect(pages.map(page=>page.map(ref=>ref.id))).toEqual([['page-0'],['page-1'],['page-2']]);expect(await loadPage('r','reflow',pages[1],[])).toEqual([blocks[1]]);});
