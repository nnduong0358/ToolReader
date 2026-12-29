import {db} from '../storage/db';

export interface DriveSession {accountKey:string;accessToken:string;expiresAt:number;clientId:string}
const slot='toolreader-tab-drive';
const keyId='drive-session-wrapping-key';

export function clearSession(){
 try{sessionStorage.removeItem(slot);}catch{}
}

export async function saveSession(session:DriveSession){
 clearSession();
 try{
  // Only the wrapped, expiring session belongs to the tab. Never cache a refresh token.
  const fresh=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  const key=await db.transaction('rw',db.meta,async()=>{
   const saved=await db.meta.get(keyId);
   if(saved)return saved.value as CryptoKey;
   await db.meta.put({key:keyId,value:fresh});
   return fresh;
  });
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const raw=new TextEncoder().encode(JSON.stringify(session));
  const payload=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,raw);
  sessionStorage.setItem(slot,JSON.stringify({iv:[...iv],payload:[...new Uint8Array(payload)]}));
 }catch{ /* Storage disabled: the live session still works. */ }
}

export async function loadSession(clientId:string):Promise<DriveSession|undefined>{
 try{
  const text=sessionStorage.getItem(slot);
  if(!text)return;
  const {iv,payload}=JSON.parse(text);
  const key=(await db.meta.get(keyId))?.value as CryptoKey;
  const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(iv)},key,new Uint8Array(payload));
  const session:DriveSession=JSON.parse(new TextDecoder().decode(raw));
  if(session.clientId===clientId&&session.expiresAt>Date.now()&&sessionStorage.getItem(slot)===text)return session;
 }catch{}
 clearSession();
}
