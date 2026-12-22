import {sha256} from '@noble/hashes/sha256';
import {bytesToHex} from '@noble/hashes/utils';
import {db} from './db';
import {locked} from './locks';
import type {SourceBlob} from './document-model';
import {ContentError} from '../content/errors';
export async function hashBlob(blob:Blob):Promise<string>{const hash=sha256.create();const reader=blob.stream().getReader();try{while(true){const next=await reader.read();if(next.done)break;hash.update(next.value);}}finally{reader.releaseLock();}return bytesToHex(hash.digest());}
async function root(){if(typeof navigator==='undefined'||!navigator.storage?.getDirectory)throw new Error('OPFS unavailable');return navigator.storage.getDirectory();}
export async function putBlob(blob:Blob,expectedHash?:string):Promise<SourceBlob>{
 const hash=await hashBlob(blob);if(expectedHash&&expectedHash!==hash)throw new ContentError('INTEGRITY_FAILED','Kiểm tra hash tệp thất bại');
 return locked(`blob:${hash}`,async()=>{const existing=await db.blobs.get(hash);if(existing){try{const old=await getBlob(hash);if(old.size===blob.size)return existing;}catch{/* restore missing bytes */}}
 const key=`blob-${hash}`;let record:SourceBlob={hash,byteLength:blob.size,mime:blob.type||'application/octet-stream',storageKey:key,storageBackend:'idb',verifiedAt:Date.now(),blob};
 try{const directory=await root();const handle=await directory.getFileHandle(key,{create:true});const writable=await handle.createWritable();await blob.stream().pipeTo(writable);const check=await handle.getFile();if(check.size!==blob.size||await hashBlob(check)!==hash){await directory.removeEntry(key);throw new ContentError('INTEGRITY_FAILED','Tệp ghi chưa đầy đủ');}record={...record,storageBackend:'opfs',blob:undefined};}catch(error){if(error instanceof ContentError)throw error;/* IDB Blob fallback */}
 await db.blobs.put(record);return record;});
}
export async function getBlob(hash:string):Promise<Blob>{const row=await db.blobs.get(hash);if(!row)throw new ContentError('RESOURCE_MISSING','Tệp chưa có trên thiết bị',true);if(row.storageBackend==='opfs'){const handle=await (await root()).getFileHandle(row.storageKey);return handle.getFile();}if(!row.blob)throw new ContentError('RESOURCE_MISSING','Tệp cục bộ bị thiếu',true);return row.blob;}
export async function purgeUnreferenced(hash:string){await locked(`blob:${hash}`,async()=>{if(await db.refs.where('hash').equals(hash).count())return;const row=await db.blobs.get(hash);if(!row)return;if(row.storageBackend==='opfs')await (await root()).removeEntry(row.storageKey).catch(()=>{});await db.blobs.delete(hash);await db.assets.delete(hash);});}
