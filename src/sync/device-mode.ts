import {db} from '../storage/db';

export function isMobileDevice(){
 if(typeof navigator==='undefined')return false;
 const ua=navigator.userAgent;
 return (navigator as Navigator & {userAgentData?:{mobile:boolean}}).userAgentData?.mobile===true||
  /Android|iPhone|iPad|iPod|Mobile/i.test(ua)||(/Macintosh/i.test(ua)&&navigator.maxTouchPoints>1);
}

export async function storiesOnly(){
 return isMobileDevice()||(await db.meta.get('sync-stories-only'))?.value===true;
}

export function isStoryEntity(key:string){
 const [kind,,field]=key.split(':');
 return kind==='document'&&['displayName','shelf','markedRead'].includes(field);
}
