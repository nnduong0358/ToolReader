import 'fake-indexeddb/auto';
import {it,expect,afterEach} from 'vitest';
import {db} from '../../src/storage/db';
import {captureLocalChanges,ingestOperations,materialize} from '../../src/sync/mutations';
import {setPreferences,resetPreferences,getPreferences} from '../../src/storage/preferences-repository';
import {DEFAULT_PREFERENCES} from '../../src/features/settings/preferences-model';
afterEach(async()=>{await db.delete();await db.open();});
it('publishes a reset as a field deletion and does not restore the previous remote override',async()=>{
 await setPreferences(undefined,{fontSize:32});await captureLocalChanges('account',true);await materialize('account',true);
 expect((await getPreferences()).fontSize).toBe(32);
 await resetPreferences();await captureLocalChanges('account',true);await materialize('account',true);
 expect((await getPreferences()).fontSize).toBe(DEFAULT_PREFERENCES.fontSize);
 const ops=await db.ops.where('[accountKey+entityKey]').equals(['account','preferences:global:fontSize']).toArray();expect(ops.map(op=>op.kind).sort()).toEqual(['delete','set']);
 await captureLocalChanges('account',true);expect(await db.ops.count()).toBe(2);
});

it('preserves a shelf edit made between capture and materialization',async()=>{
 const account='account',id='doc',sourceHash='a'.repeat(64);
 await db.documents.put({id,sourceHash,format:'txt',originalFilename:'doc.txt',displayName:'Doc',bytes:10,
  addedAt:1,lastOpenedAt:0,localState:'remote-only',syncEnabled:true,groupIds:[],globalDictionaryEnabled:true,shelf:'read'});
 await db.driveDocs.put({accountKey:account,documentId:id,sourceHash,assetIds:[],remoteState:'ready'});
 await captureLocalChanges(account,false);
 await materialize(account,false);
 await db.documents.update(id,{shelf:'archived'});
 await materialize(account,false);
 expect((await db.documents.get(id))?.shelf).toBe('archived');
 await captureLocalChanges(account,false);
 await materialize(account,false);
 const head=await db.heads.get([account,`document:${id}:shelf`]);
 expect(head?.headOpIds).toHaveLength(1);
 expect((await db.ops.get(head!.headOpIds[0]))?.value).toBe('archived');
});


it('shares story state while keeping desktop and mobile preferences separate',async()=>{
 const account='account',id='doc',sourceHash='b'.repeat(64);
 await db.documents.put({id,sourceHash,format:'txt',originalFilename:'doc.txt',displayName:'Doc',bytes:10,
  addedAt:1,lastOpenedAt:0,localState:'remote-only',syncEnabled:true,groupIds:[],globalDictionaryEnabled:true});
 await db.driveDocs.put({accountKey:account,documentId:id,sourceHash,assetIds:[],remoteState:'ready'});
 await setPreferences(undefined,{fontSize:28});
 await setPreferences(id,{lineHeight:1.7});
 const base={accountKey:account,deviceId:'desktop',kind:'set' as const,parents:[],createdAt:1,state:'sent' as const};
 await ingestOperations(account,[
  {...base,opId:'shelf',entityKey:`document:${id}:shelf`,value:'archived'},
  {...base,opId:'font',entityKey:'preferences:global:fontSize',value:36},
  {...base,opId:'line',entityKey:`preferences:${id}:lineHeight`,value:2.2},
  {...base,opId:'dictionary',entityKey:`document:${id}:globalDictionaryEnabled`,value:false},
 ]);
 await captureLocalChanges(account,true,true);
 await materialize(account,true,true);
 expect((await db.documents.get(id))?.shelf).toBe('archived');
 expect((await db.documents.get(id))?.globalDictionaryEnabled).toBe(false);
 expect((await getPreferences()).fontSize).toBe(28);
 expect((await getPreferences(id)).lineHeight).toBe(DEFAULT_PREFERENCES.lineHeight);
 const pending=await db.ops.where('state').equals('pending').toArray();
 expect(pending.filter(op=>op.entityKey.includes('preferences:')).every(op=>op.entityKey.startsWith('mobile-preferences:'))).toBe(true);
 expect(pending.some(op=>op.entityKey==='mobile-preferences:global:fontSize')).toBe(true);
 await db.preferences.clear(); // Reuse the journal with an empty desktop profile.
 await materialize(account,true,false);
 expect((await getPreferences()).fontSize).toBe(36);
 expect((await getPreferences(id)).fontSize).toBe(36);
});

it('allows wordsPerPage below 100 and ignores non-finite values',async()=>{
 await setPreferences(undefined,{wordsPerPage:25});
 expect((await getPreferences()).wordsPerPage).toBe(25);
 await setPreferences(undefined,{wordsPerPage:1});
 expect((await getPreferences()).wordsPerPage).toBe(1);
 await setPreferences(undefined,{wordsPerPage:Number.NaN});
 expect((await getPreferences()).wordsPerPage).toBe(1);
});

it('applies global preferences to every document even if a legacy document row exists',async()=>{
 await setPreferences(undefined,{fontSize:24,theme:'dark'});
 await setPreferences('legacy-doc',{fontSize:40,theme:'sepia'});
 expect(await getPreferences('legacy-doc')).toMatchObject({fontSize:24,theme:'dark'});
});


it('preserves a font edit or reset made after settings are captured',async()=>{
 const account='account';
 await setPreferences(undefined,{fontSize:32,fontFamily:'Arial, sans-serif'});
 await captureLocalChanges(account,true);
 await setPreferences(undefined,{fontSize:35});
 await materialize(account,true);
 expect((await getPreferences()).fontSize).toBe(35);
 await resetPreferences();
 await materialize(account,true);
 expect((await getPreferences()).fontFamily).toBe(DEFAULT_PREFERENCES.fontFamily);
});
