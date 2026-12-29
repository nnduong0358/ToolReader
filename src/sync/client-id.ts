import {GOOGLE_CLIENT_ID} from '../app/env';

const key='toolreader-public-client-id';
const localHost=()=>['localhost','127.0.0.1','[::1]'].includes(location.hostname);
const publicId=/^[a-z0-9-]+\.apps\.googleusercontent\.com$/i;

// Only the public application ID is shared between ports on the same local host.
// Access tokens remain in memory and are never sent to the local server.
export function rememberClientId(value:string){
 const id=value.trim();
 try{localStorage.setItem(key,id);}catch{ /* Private browsing may disable storage. */ }
 if(localHost()&&publicId.test(id)){
  try{document.cookie=`${key}=${id}; Max-Age=31536000; Path=/; SameSite=Strict`;}catch{}
 }
}

export function savedClientId(){
 if(GOOGLE_CLIENT_ID)return GOOGLE_CLIENT_ID;
 try{
  const saved=localStorage.getItem(key)?.trim();
  if(saved){
   if(localHost()&&publicId.test(saved))rememberClientId(saved);
   return saved;
  }
  if(localHost()){
   const shared=document.cookie.split('; ').find(pair=>pair.startsWith(key+'='))?.slice(key.length+1);
   if(shared&&publicId.test(shared))return shared;
  }
 }catch{}
 return '';
}
