import {mimeFor,resolvePath,type Archive} from './archive-reader';
import type {ParseInput} from './adapter';
export async function resolveImage(reference:string,base:string,input:ParseInput,archive?:Archive):Promise<Blob|undefined>{
  if(!reference)return;
  if(reference.startsWith('data:')){
    const match=/^data:(image\/(?:png|jpeg|gif|webp|bmp));base64,([\s\S]+)$/i.exec(reference);
    if(!match||match[2].length>140_000_000)return;
    const binary=atob(match[2]);const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));return new Blob([bytes],{type:match[1]});
  }
  if(/^https?:\/\//i.test(reference)){
    if(!input.allowRemoteImages)return;
    const response=await fetch(reference,{credentials:'omit',referrerPolicy:'no-referrer'});if(!response.ok)return;const blob=await response.blob();return blob.type.startsWith('image/')?blob:undefined;
  }
  if(/^[a-z][a-z0-9+.-]*:/i.test(reference))return;
  const path=resolvePath(base,reference);
  if(archive?.has(path))return archive.blob(path,mimeFor(path));
  const companion=input.companions?.find(item=>item.path===path||item.path===reference);
  return companion?.blob;
}
