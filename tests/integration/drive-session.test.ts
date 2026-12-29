import 'fake-indexeddb/auto';
import {it,expect,afterEach,vi} from 'vitest';
import {db} from '../../src/storage/db';
import {clearSession,loadSession,saveSession} from '../../src/sync/session';

afterEach(async()=>{
 vi.unstubAllGlobals();
 await db.delete();
 await db.open();
});

it('only restores the current client’s unexpired tab session and clears it on logout',async()=>{
 const tab=new Map<string,string>();
 vi.stubGlobal('sessionStorage',{
  setItem:(k:string,v:string)=>tab.set(k,v),
  getItem:(k:string)=>tab.get(k),
  removeItem:(k:string)=>tab.delete(k)
 });
 const session={clientId:'example',accessToken:'temporary-google-token',accountKey:'account',expiresAt:Date.now()+60000};
 await saveSession(session);
 expect(await loadSession('example')).toEqual(session);
 expect([...tab.values()].join('')).not.toContain(session.accessToken);
 expect(JSON.stringify(await db.meta.toArray())).not.toContain(session.accessToken);
 expect(await loadSession('other')).toBeUndefined();
 expect(tab.size).toBe(0);
 await saveSession({...session,expiresAt:Date.now()-1});
 expect(await loadSession('example')).toBeUndefined();
 expect(tab.size).toBe(0);
 await saveSession(session);
 clearSession();
 expect(await loadSession('example')).toBeUndefined();
});
