import {db,type ReadingPreferences} from './db';import {DEFAULT_PREFERENCES,validatedPreferences,type Preferences} from '../features/settings/preferences-model';
export async function getPreferences(_documentId?:string):Promise<Preferences>{const global=await db.preferences.get('global');return {...DEFAULT_PREFERENCES,...global} as Preferences;}
export async function setPreferences(documentId:string|undefined,patch:Partial<ReadingPreferences>){
 const id=documentId??'global';
 const validated=validatedPreferences(patch);
 await db.transaction('rw',db.preferences,async()=>{
  const existing=await db.preferences.get(id);
  await db.preferences.put({...existing,id,scope:documentId?'document':'global',documentId,...validated});
 });
}
export async function resetPreferences(documentId?:string){await db.preferences.delete(documentId??'global');}
