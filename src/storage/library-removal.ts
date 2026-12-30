import {db} from './db';import {purgeUnreferenced} from './blob-store';import {cancelImport} from '../content/import-coordinator';import {locked} from './locks';
import {assertDocumentCanBeRemoved} from './document-repository';
export async function removeDocument(documentId:string,localOnly=false){
 assertDocumentCanBeRemoved(await db.documents.get(documentId));
 const jobs=await db.jobs.where('documentId').equals(documentId).toArray();for(const job of jobs)if(!['ready','failed','cancelled'].includes(job.state))await cancelImport(job.id);
 return locked(`document:${documentId}`,async()=>{const doc=await db.documents.get(documentId);if(!doc)return;assertDocumentCanBeRemoved(doc);const revisions=await db.revisions.where('documentId').equals(documentId).toArray();const hashes=new Set<string>();
 await db.transaction('rw',[db.documents,db.refs,db.revisions,db.batches,db.pdfText,db.companions,db.jobs,db.reading,db.recent,db.bookmarks,db.preferences,db.rules,db.dictionaries,db.memberships],async()=>{
  const sourceRefs=await db.refs.where('[ownerType+ownerId]').equals(['document',documentId]).toArray();for(const ref of sourceRefs)hashes.add(ref.hash);await db.refs.where('[ownerType+ownerId]').equals(['document',documentId]).delete();
  for(const revision of revisions){const refs=await db.refs.where('[ownerType+ownerId]').equals(['revision',revision.id]).toArray();for(const ref of refs)hashes.add(ref.hash);await db.refs.where('[ownerType+ownerId]').equals(['revision',revision.id]).delete();await db.batches.where('revisionId').equals(revision.id).delete();await db.pdfText.where('revisionId').equals(revision.id).delete();await db.revisions.delete(revision.id);}
  await db.companions.where('documentId').equals(documentId).delete();await db.jobs.where('documentId').equals(documentId).delete();
  if(localOnly)await db.documents.update(documentId,{localState:'remote-only',activeRevisionId:undefined,pendingRevisionId:undefined,error:undefined});else{await db.documents.delete(documentId);await db.reading.delete(documentId);await db.recent.delete(documentId);await db.bookmarks.where('documentId').equals(documentId).delete();await db.preferences.delete(documentId);await db.rules.where('dictionaryId').equals(`document:${documentId}`).delete();await db.dictionaries.delete(`document:${documentId}`);await db.memberships.where('documentId').equals(documentId).delete();}
 });for(const hash of hashes)await purgeUnreferenced(hash);
 });
}
