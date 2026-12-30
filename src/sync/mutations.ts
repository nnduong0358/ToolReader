import {db,type SyncOperation,type ReadingPreferences,type ReadingState,type Bookmark,type ReplacementRule,type RecentEntry,type LibraryGroup} from '../storage/db';import {canonical,mergeHeads,isConflict} from './revision-merge';import {replaceDocumentGroups,removeGroup} from '../storage/groups-repository';
import {isDocumentShelf} from '../storage/document-model';
import {isMobileDevice} from './device-mode';
import {locked} from '../storage/locks';
const fields=['fontFamily','fontSize','lineHeight','paragraphSpacing','contentWidth','alignment','textColor','backgroundColor','theme','mode','wordsPerPage','toolbarAutoHide'] as const;
const preferenceKind=(mobile:boolean)=>mobile?'mobile-preferences':'preferences';
function matchesDevice(key:string,mobile:boolean){
 const [kind]=key.split(':');
 return kind!=='preferences'&&kind!=='mobile-preferences'||kind===preferenceKind(mobile);
}
const baselineKey=(account:string)=>`sync-baseline:${account}`;
async function deviceId(){const old=await db.meta.get('deviceId');if(typeof old?.value==='string')return old.value;const id=crypto.randomUUID();await db.meta.put({key:'deviceId',value:id});return id;}
async function scopedIds(account:string){return new Set((await db.driveDocs.where('accountKey').equals(account).toArray()).filter(d=>d.remoteState==='ready').map(d=>d.documentId));}
async function currentValues(account:string,personal:boolean,mobile:boolean){const ids=await scopedIds(account);const baseline=(await db.meta.get(baselineKey(account)))?.value as Record<string,string>|undefined;const result:Record<string,unknown>={};
 for(const doc of await db.documents.toArray()){
  if(!ids.has(doc.id)||!doc.syncEnabled)continue;
  const prefix='document:'+doc.id+':';
  // An explicit shelf change is valid even before the first download.
  if(doc.shelf!==undefined)result[prefix+'shelf']=doc.shelf;
  if(typeof doc.markedRead==='boolean')result[prefix+'markedRead']=doc.markedRead;
  if(doc.localState==='remote-only'&&baseline?.[prefix+'displayName']===undefined)continue;
  result[prefix+'displayName']=doc.displayName;
  result[prefix+'globalDictionaryEnabled']=doc.globalDictionaryEnabled;
  result[prefix+'groupIds']=doc.groupIds;
 }
 for(const state of await db.reading.toArray())if(ids.has(state.documentId))result[`reading:${state.documentId}`]={...state,revisionHeads:undefined};
 for(const item of await db.recent.toArray())if(ids.has(item.documentId))result[`recent:${item.documentId}`]={...item,revisionHeads:undefined};
 for(const item of await db.bookmarks.toArray())if(ids.has(item.documentId))result[`bookmark:${item.id}`]={...item,revisionHeads:undefined};
 for(const prefs of await db.preferences.toArray())if(prefs.id==='global'?personal:ids.has(prefs.id))for(const name of fields)if(prefs[name]!==undefined)result[`${preferenceKind(mobile)}:${prefs.id}:${name}`]=prefs[name];
 for(const rule of await db.rules.toArray())if(rule.dictionaryId==='global'?personal:ids.has(rule.dictionaryId.slice(9)))result[`rule:${rule.id}`]={...rule,revisionHeads:undefined};
 if(personal)for(const group of await db.groups.toArray())result[`group:${group.id}`]={...group,revisionHeads:undefined};
 return result;}
async function knownHeads(account:string,key:string){return (await db.heads.get([account,key]))?.headOpIds??[];}
export async function captureLocalChanges(account:string,personal:boolean,mobile=isMobileDevice()){
 const values=await currentValues(account,personal,mobile);
 const baseline=(await db.meta.get(baselineKey(account)))?.value as Record<string,string>|undefined??{};
 const device=await deviceId();
 // A removed override is a synchronized field deletion. Only capture it for a
 // document that remains in the local library, or enabled personal settings.
 {
  const ids=await scopedIds(account);
  const documents=new Set((await db.documents.toArray()).filter(doc=>doc.syncEnabled).map(doc=>doc.id));
  for(const key of Object.keys(baseline)){
   const [kind,id]=key.split(':');
   if(kind===preferenceKind(mobile)&&baseline[key]!=='null'&&!Object.hasOwn(values,key)&&(id==='global'?personal:ids.has(id)&&documents.has(id)))values[key]=null;
  }
 }
 await db.transaction('rw',[db.ops,db.heads,db.meta],async()=>{
  for(const [key,value] of Object.entries(values)){
   const serialized=canonical(value);if(baseline[key]===serialized)continue;
   const op:SyncOperation={opId:crypto.randomUUID(),accountKey:account,deviceId:device,entityKey:key,kind:value===null&&key.startsWith(preferenceKind(mobile)+':')?'delete':'set',parents:await knownHeads(account,key),value,createdAt:Date.now(),state:'pending'};
   await db.ops.put(op);await db.heads.put({accountKey:account,entityKey:key,headOpIds:[op.opId]});baseline[key]=serialized;
  }
  await db.meta.put({key:baselineKey(account),value:baseline});
 });
}
export function validOperation(operation:SyncOperation,account:string){return !!operation&&operation.accountKey===account&&typeof operation.opId==='string'&&typeof operation.entityKey==='string'&&operation.entityKey.length<500&&typeof operation.deviceId==='string'&&['set','delete'].includes(operation.kind)&&Array.isArray(operation.parents)&&operation.parents.every(p=>typeof p==='string'&&p!==operation.opId)&&Number.isFinite(operation.createdAt);}
export async function ingestOperations(account:string,operations:SyncOperation[]){await db.transaction('rw',db.ops,async()=>{for(const operation of operations){if(!validOperation(operation,account))throw Error('Nhật ký đồng bộ không hợp lệ.');const existing=await db.ops.get(operation.opId);if(existing){if(canonical({...existing,state:undefined})!==canonical({...operation,state:undefined}))throw Error('Operation ID không nhất quán.');}else await db.ops.put({...operation,state:'received'});}});}
async function applyValue(key:string,op:SyncOperation,ids:Set<string>,personal:boolean,baseline?:string){const [kind,id,field]=key.split(':');const value=op.value as any;
 if(kind==='document'&&ids.has(id)&&field==='shelf'){
  const shelf=op.value;
  if(op.kind!=='set'||!isDocumentShelf(shelf))return false;
  return locked(`document:${id}`,()=>db.transaction('rw',db.documents,async()=>{
   const doc=await db.documents.get(id);
   if(!doc)return false;
   if(doc.shelf===shelf)return true;
   // A user edit made after capture must survive materialization of an older head.
   if(doc.shelf!==undefined&&canonical(doc.shelf)!==baseline)return false;
   await db.documents.update(id,{shelf});
   return true;
  }));
 }
 if(kind==='document'&&ids.has(id)&&['displayName','globalDictionaryEnabled','groupIds','markedRead'].includes(field)){if(op.kind==='set'){if(field==='groupIds'){if(!Array.isArray(value)||value.some(item=>typeof item!=='string'))return false;await replaceDocumentGroups(id,value);}else if(field==='displayName'?typeof value==='string':typeof value==='boolean')await db.documents.update(id,{[field]:value});else return false;}return true;}if(kind==='reading'&&ids.has(id)){if(op.kind==='delete')await db.reading.delete(id);else if(value?.documentId===id&&value.anchor&&typeof value.progressRatio==='number')await db.reading.put(value as ReadingState);return true;}if(kind==='recent'&&ids.has(id)){if(op.kind==='delete')await db.recent.delete(id);else if(value?.documentId===id)await db.recent.put(value as RecentEntry);return true;}if(kind==='bookmark'&&value?.id===id&&ids.has(value.documentId)){await db.bookmarks.put({...value,deleted:op.kind==='delete'||value.deleted} as Bookmark);return true;}
 const preferenceField=fields.find(name=>name===field);
 if(kind==='preferences'&&(id==='global'?personal:ids.has(id))&&preferenceField){
  return db.transaction('rw',db.preferences,async()=>{
   const old=await db.preferences.get(id);
   const current=canonical(old?.[preferenceField]);
   const incoming=canonical(op.kind==='delete'?undefined:op.value);
   if(current===incoming)return true;
   // Preserve edits made after the sync pass captured the local values.
   if(current!==(baseline??'null'))return false;
   const next:ReadingPreferences={...old,id,scope:id==='global'?'global':'document',documentId:id==='global'?undefined:id};
   if(op.kind==='set')Object.assign(next,{[preferenceField]:op.value});
   else delete next[preferenceField];
   await db.preferences.put(next);
   return true;
  });
 }
 if(kind==='rule'&&value?.id===id&&typeof value.sourceText==='string'&&typeof value.replacementText==='string'&&(value.dictionaryId==='global'?personal:ids.has(String(value.dictionaryId).slice(9)))){await db.rules.put({...value,deleted:op.kind==='delete'||value.deleted} as ReplacementRule);return true;}if(kind==='group'&&personal&&value?.id===id&&typeof value.name==='string'){await db.groups.put({...value,deleted:op.kind==='delete'||value.deleted} as LibraryGroup);if(op.kind==='delete'||value.deleted)await removeGroup(id);return true;}return false;}
export async function materialize(account:string,personal:boolean,mobile=isMobileDevice()){const ids=await scopedIds(account),ops=await db.ops.where('accountKey').equals(account).toArray();const groups=new Map<string,SyncOperation[]>();for(const op of ops){if(!matchesDevice(op.entityKey,mobile))continue;const list=groups.get(op.entityKey)??[];list.push(op);groups.set(op.entityKey,list);}const baseline=(await db.meta.get(baselineKey(account)))?.value as Record<string,string>|undefined??{};
 for(const [key,operations] of groups){const heads=mergeHeads(operations);await db.heads.put({accountKey:account,entityKey:key,headOpIds:heads.map(h=>h.opId)});if(heads.length&&!isConflict(heads)){const head=heads[0];if(await applyValue(key.replace(/^mobile-preferences:/,'preferences:'),head,ids,personal,baseline[key]))baseline[key]=canonical(head.value);}}
 await db.meta.put({key:baselineKey(account),value:baseline});}
export async function listConflicts(account:string,mobile=isMobileDevice()){const records=await db.heads.where('accountKey').equals(account).toArray();const result:{key:string;heads:SyncOperation[]}[]=[];for(const row of records){if(!matchesDevice(row.entityKey,mobile))continue;const heads=(await db.ops.bulkGet(row.headOpIds)).filter((v):v is SyncOperation=>!!v);if(isConflict(heads))result.push({key:row.entityKey,heads});}return result;}
export async function resolveConflict(account:string,key:string,chosen:SyncOperation,personal:boolean,mobile=isMobileDevice()){if(!matchesDevice(key,mobile))return;const parents=await knownHeads(account,key);if(!parents.includes(chosen.opId))throw Error('Xung đột đã thay đổi, vui lòng kiểm tra lại.');const operation:SyncOperation={...chosen,opId:crypto.randomUUID(),deviceId:await deviceId(),parents,state:'pending',createdAt:Date.now()};await db.ops.put(operation);await materialize(account,personal,mobile);}
