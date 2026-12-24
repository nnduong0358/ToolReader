import {db} from './db';
export async function createGroup(name:string){if(!name.trim())throw Error('Tên nhóm không được trống.');const group={id:crypto.randomUUID(),name:name.trim(),createdAt:Date.now()};await db.groups.put(group);return group.id;}
export async function renameGroup(id:string,name:string){if(!name.trim())throw Error('Tên nhóm không được trống.');await db.groups.update(id,{name:name.trim()});}
export async function removeGroup(id:string){await db.transaction('rw',[db.groups,db.memberships,db.documents],async()=>{
 await db.groups.update(id,{deleted:true});const members=await db.memberships.where('groupId').equals(id).toArray();for(const member of members)await db.memberships.update([id,member.documentId],{present:false});
 for(const doc of await db.documents.filter(item=>item.groupIds.includes(id)).toArray()){await db.documents.update(doc.id,{groupIds:doc.groupIds.filter(group=>group!==id)});await db.memberships.put({groupId:id,documentId:doc.id,present:false});}
 });}
export async function replaceDocumentGroups(documentId:string,groupIds:string[]){await db.transaction('rw',[db.documents,db.groups,db.memberships],async()=>{
 const doc=await db.documents.get(documentId);if(!doc)return;const deleted=new Set((await db.groups.filter(group=>group.deleted===true).toArray()).map(group=>group.id));const next=new Set(groupIds.filter(id=>!deleted.has(id)));
 const previous=await db.memberships.where('documentId').equals(documentId).toArray();for(const item of previous)if(!next.has(item.groupId))await db.memberships.update([item.groupId,documentId],{present:false});for(const groupId of next)await db.memberships.put({documentId,groupId,present:true});await db.documents.update(documentId,{groupIds:[...next]});
 });}
export async function assignGroup(documentId:string,groupId:string,present:boolean){await db.transaction('rw',[db.documents,db.groups,db.memberships],async()=>{const doc=await db.documents.get(documentId),group=await db.groups.get(groupId);if(!doc||!group||group.deleted)throw Error('Truyện hoặc nhóm không tồn tại.');const groups=new Set(doc.groupIds);if(present)groups.add(groupId);else groups.delete(groupId);await db.documents.update(documentId,{groupIds:[...groups]});await db.memberships.put({documentId,groupId,present});});}
