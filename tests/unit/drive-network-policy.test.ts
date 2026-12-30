import {afterEach,expect,it,vi} from 'vitest';
import {checkDriveNetwork,withDriveNetwork} from '../../src/sync/network-policy';

afterEach(()=>vi.unstubAllGlobals());

function network(type?:string,online=true){
 const connection=Object.assign(new EventTarget(),{type,effectiveType:'4g'});
 const confirm=vi.fn();
 vi.stubGlobal('navigator',{onLine:online,connection});
 vi.stubGlobal('window',Object.assign(new EventTarget(),{confirm}));
 return {connection,confirm};
}

it('asks for approval when only a speed estimate is available',async()=>{
 const {confirm}=network();
 confirm.mockReturnValueOnce(false).mockReturnValueOnce(true);
 const result=await withDriveNetwork('read',undefined,async({allow})=>[allow('transfer'),allow('transfer')]);
 expect(result).toEqual([false,false]);
 expect(confirm).toHaveBeenCalledTimes(1);
 await expect(withDriveNetwork('read',undefined,async({allow})=>allow('transfer'))).resolves.toBe(true);
 expect(confirm).toHaveBeenCalledTimes(2);
});

it('stops a transfer when the connection changes from Wi-Fi to mobile data',async()=>{
 const {connection,confirm}=network('wifi');
 await withDriveNetwork('read',undefined,async({allow,signal})=>{
  expect(allow('transfer')).toBe(true);
  connection.type='cellular';
  connection.dispatchEvent(new Event('change'));
  expect(signal.aborted).toBe(true);
  expect(()=>checkDriveNetwork(signal)).toThrow('Kết nối mạng đã thay đổi');
 });
 expect(confirm).not.toHaveBeenCalled();
});

it('automatically syncs over mobile data and keeps going when Wi-Fi becomes available',async()=>{
 const {connection,confirm}=network('cellular');
 await withDriveNetwork('background',undefined,async({allow,signal})=>{
  expect(allow('journal-read')).toBe(true);
  connection.type='wifi';
  connection.dispatchEvent(new Event('change'));
  expect(allow('transfer')).toBe(true);
  expect(signal.aborted).toBe(false);
 });
 expect(confirm).not.toHaveBeenCalled();
});

it('starts no Drive work while offline',async()=>{
 const {confirm}=network('none',false);
 const work=vi.fn();
 await expect(withDriveNetwork('background',undefined,work)).rejects.toHaveProperty('name','AbortError');
 expect(work).not.toHaveBeenCalled();
 expect(confirm).not.toHaveBeenCalled();
});
