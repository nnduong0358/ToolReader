import {currentAccount} from './auth';
import {syncJournal} from './journal';
import {db} from '../storage/db';
export function startForegroundSync(){
 let syncing=false;
 async function sync(){
  const account=currentAccount();if(syncing||!account||!navigator.onLine||document.visibilityState!=='visible')return;
  syncing=true;
  try{const personal=(await db.meta.get('sync-personal'))?.value===true;await syncJournal(account,personal);}
  catch{ /* The Drive page provides retry and reauthorization controls. */ }
  finally{syncing=false;}
 }
 const timer=window.setInterval(()=>void sync(),60000);
 window.addEventListener('online',sync);document.addEventListener('visibilitychange',sync);
 return()=>{window.clearInterval(timer);window.removeEventListener('online',sync);document.removeEventListener('visibilitychange',sync);};
}
