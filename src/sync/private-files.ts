import type {FileProgress} from './progress';
import {hashBlob} from '../storage/blob-store';
import {locked} from '../storage/locks';
import {DRIVE,driveFetch,getRemote,listFiles,property,type RemoteFile} from './drive-client';
import {downloadVerified,uploadVerified} from './transfers';

const encoder=new TextEncoder();
const chunkSize=4*1024*1024;
const keyKind='vault-key-v1';
type Kind='source'|'bundle'|'ops';
type Header={name:string;size:number;hash:string;properties:Record<string,string>};
type Key={id:string;key:CryptoKey};
const keys=new Map<string,Key>();
const writers=new Map<string,Key>();
// Cache decrypted headers only for the current session. Cleanup always authenticates a fresh copy.
const headers=new Map<string,Map<string,RemoteFile>>();
if(typeof window!=='undefined'){
 const clear=()=>{keys.clear();writers.clear();headers.clear();};
 window.addEventListener('toolreader-drive-connected',clear);
 window.addEventListener('toolreader-drive-expired',clear);
 window.addEventListener('toolreader-drive-disconnected',clear);
}

export function listKind(account:string,kind:string,space='drive'){
 return listFiles(account,`trashed = false and ${property('toolReaderKind',kind)}`,space);
}

async function readKey(account:string,id:string,refresh=false):Promise<Key>{
 const cacheKey=account+':'+id;
 const cached=keys.get(cacheKey);
 if(cached&&!refresh)return cached;
 const file=await getRemote(account,id);
 if(!file||file.trashed||file.appProperties?.toolReaderKind!==keyKind||Number(file.size)!==32)
  throw Error('Không tìm thấy khóa trong dữ liệu ứng dụng trên Drive. Kiểm tra tài khoản và Client ID.');
 const bytes=await (await driveFetch(account,`${DRIVE}/files/${encodeURIComponent(id)}?alt=media`)).blob();
 if(bytes.size!==32||await hashBlob(bytes)!==file.appProperties.payloadHash)throw Error('Khóa Drive không hợp lệ.');
 const key=await crypto.subtle.importKey('raw',await bytes.arrayBuffer(),'AES-GCM',false,['encrypt','decrypt']);
 keys.set(cacheKey,{id,key});
 return {id,key};
}

function writeKey(account:string,signal?:AbortSignal){
 return locked('drive-vault-key:'+account,async()=>{
  signal?.throwIfAborted();
  const cached=writers.get(account);
  if(cached)return cached;
  const existing=await listKind(account,keyKind,'appDataFolder');
  const file=existing[0]??await uploadVerified(account,new Blob([crypto.getRandomValues(new Uint8Array(32))]),
   crypto.randomUUID()+'.bin',keyKind,{},'appDataFolder',signal);
  // Read back the hidden key before publishing anything encrypted with it.
  const key=await readKey(account,file.id);
  writers.set(account,key);
  return key;
 });
}

// Random 96-bit IV per operation. Bind every piece to the file, account, order and total size.
async function seal(key:CryptoKey,data:ArrayBuffer,context:string){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(context)},key,data);
 const result=new Uint8Array(12+cipher.byteLength);
 result.set(iv);result.set(new Uint8Array(cipher),12);
 return result;
}
async function open(key:CryptoKey,data:Uint8Array<ArrayBuffer>,context:string){
 try{
  return await crypto.subtle.decrypt({name:'AES-GCM',iv:data.subarray(0,12),additionalData:encoder.encode(context)},key,data.subarray(12));
 }catch{throw Error('Không thể xác thực bản mã hóa trên Drive. Bản cục bộ được giữ nguyên.');}
}

export async function uploadPrivate(account:string,blob:Blob,name:string,kind:Kind,properties:Record<string,string>,parent:string,signal?:AbortSignal,report?:FileProgress){
 signal?.throwIfAborted();
 const label=kind==='source'?'tệp gốc':'gói nội dung';
 report?.('Đang mã hóa '+label,0,blob.size);
 const {id,key}=await writeKey(account,signal);
 const fileId=crypto.randomUUID();
 const type='vault-'+kind;
 const context=JSON.stringify([account,type,id,fileId]);
 const header:Header={name,size:blob.size,hash:await hashBlob(blob),properties};
 const encoded=await seal(key,encoder.encode(JSON.stringify(header)).buffer,context);
 const parts=btoa(String.fromCharCode(...encoded)).match(/.{1,110}/g)!;
 // Drive limits the number and byte length of private properties.
 if(parts.length>24)throw Error('Tên tệp quá dài để mã hóa. Hãy rút ngắn tên tệp.');
 const metadata:Record<string,string>={kid:id,object:fileId,parts:String(parts.length)};
 parts.forEach((part,i)=>metadata['p'+i]=part);
 const chunks:BlobPart[]=[];
 for(let offset=0;offset<Math.max(1,blob.size);offset+=chunkSize){
  signal?.throwIfAborted();
  const bytes=await blob.slice(offset,offset+chunkSize).arrayBuffer();
  chunks.push(await seal(key,bytes,context+':'+blob.size+':'+offset));
  report?.('Đang mã hóa '+label,offset+bytes.byteLength,blob.size);
 }
 const payload=new Blob(chunks,{type:'application/octet-stream'});
 const sent=(offset:number)=>report?.('Đang tải lên '+label,offset,payload.size);
 sent(0);
 const file=await uploadVerified(account,payload,fileId+'.bin',type,metadata,parent,signal,sent);
 return privateInfo(account,file);
}

export async function privateInfo(account:string,file:RemoteFile,refresh=false):Promise<RemoteFile>{
 const p=file.appProperties;
 if(!p?.toolReaderKind?.startsWith('vault-'))return file;
 const count=Number(p.parts);
 if(!p.payloadHash||!p.kid||!p.object||!Number.isInteger(count)||count<1||count>24)throw Error('Thiếu thông tin giải mã tệp Drive.');
 const {key}=await readKey(account,p.kid,refresh);
 const context=JSON.stringify([account,p.toolReaderKind,p.kid,p.object]);
 const bytes=atob(Array.from({length:count},(_,i)=>p['p'+i]).join(''));
 const clear=await open(key,Uint8Array.from(bytes,c=>c.charCodeAt(0)),context);
 const header:Header=JSON.parse(new TextDecoder().decode(clear));
 const size=Number(file.size);
 const expectedSize=header.size+28*Math.max(1,Math.ceil(header.size/chunkSize));
 if(!Number.isSafeInteger(header.size)||header.size<0||
    (size!==expectedSize&&!(header.size===0&&size===0)))
  throw Error('Kích thước bản mã hóa không khớp.');
 return {...file,name:header.name,size:String(header.size),appProperties:{
  ...header.properties,toolReaderKind:p.toolReaderKind.slice(6),payloadHash:header.hash,
  cipherHash:p.payloadHash,kid:p.kid,context,cipherSize:String(file.size)
 }};
}

export async function listPrivate(account:string,kind:Kind){
 const files=await listKind(account,'vault-'+kind,kind==='ops'?'appDataFolder':'drive');
 const slot=account+':'+kind;
 const previous=headers.get(slot);
 const next=new Map<string,RemoteFile>();
 headers.set(slot,next);
 for(const file of files){
  const fingerprint=JSON.stringify(file);
  next.set(fingerprint,previous?.get(fingerprint)??await privateInfo(account,file));
 }
 return [...next.values()];
}

export async function downloadPrivate(account:string,file:RemoteFile,signal?:AbortSignal,report?:FileProgress){
 const p=file.appProperties;
 if(!p?.payloadHash)throw Error('Thiếu thông tin kiểm tra tệp Drive.');
 const received=(offset:number)=>report?.(p.cipherHash?'Tải lại để kiểm tra':'Đang tải bản cũ',offset,Number(p.cipherSize??file.size));
 received(0);
 if(!p.cipherHash)return downloadVerified(account,file.id,p.payloadHash,Number(file.size),signal,received);
 const {key}=await readKey(account,p.kid);
 const cipher=await downloadVerified(account,file.id,p.cipherHash,Number(p.cipherSize),signal,received);
 report?.('Đang xác thực nội dung…');
 const chunks:BlobPart[]=[];
 const size=Number(file.size);
 const chunkCount=Math.ceil(cipher.size/(chunkSize+28));
 for(let index=0;index<chunkCount;index++){
  signal?.throwIfAborted();
  const start=index*(chunkSize+28);
  const slice=await cipher.slice(start,start+chunkSize+28).arrayBuffer();
  chunks.push(await open(key,new Uint8Array(slice),p.context+':'+size+':'+index*chunkSize));
 }
 const clear=new Blob(chunks);
 if(await hashBlob(clear)!==p.payloadHash)throw Error('Nội dung giải mã không khớp tệp gốc.');
 return clear;
}
