import 'fake-indexeddb/auto';
import {it,expect,vi,afterEach} from 'vitest';
import {db} from '../../src/storage/db';
import {hashBlob} from '../../src/storage/blob-store';
import {downloadVerified} from '../../src/sync/transfers';
import {driveFetch,getRemote} from '../../src/sync/drive-client';
vi.mock('../../src/sync/drive-client',()=>({DRIVE:'https://mock.test/drive',UPLOAD:'https://mock.test/upload',DriveError:class extends Error{},driveFetch:vi.fn(),getRemote:vi.fn(),generateId:vi.fn(),listFiles:vi.fn(),property:vi.fn()}));
afterEach(async()=>{vi.resetAllMocks();await db.delete();await db.open();});
it('resumes verified ranges after a failed request',async()=>{
 const source=new Blob(['abcdef']);const hash=await hashBlob(source);vi.mocked(getRemote).mockResolvedValue({id:'f',name:'story.txt',size:'6',version:'1',sha256Checksum:hash});
 vi.mocked(driveFetch).mockResolvedValueOnce(new Response('abc',{status:206,headers:{'Content-Range':'bytes 0-2/6'}})).mockRejectedValueOnce(Error('offline'));
 await expect(downloadVerified('account','f',hash,6)).rejects.toThrow('offline');expect(await db.transferChunks.count()).toBe(1);
 vi.mocked(driveFetch).mockResolvedValueOnce(new Response('def',{status:206,headers:{'Content-Range':'bytes 3-5/6'}}));
 expect(await(await downloadVerified('account','f',hash,6)).text()).toBe('abcdef');expect(vi.mocked(driveFetch).mock.calls.at(-1)?.[2]?.headers).toEqual({Range:'bytes=3-5'});expect(await db.transferChunks.count()).toBe(0);expect((await db.transfers.toArray())[0].state).toBe('complete');
});
