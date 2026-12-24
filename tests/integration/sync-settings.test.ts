import 'fake-indexeddb/auto';
import {it,expect,afterEach} from 'vitest';
import {db} from '../../src/storage/db';
import {captureLocalChanges,materialize} from '../../src/sync/mutations';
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
