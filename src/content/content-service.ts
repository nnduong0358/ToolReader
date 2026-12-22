import {db} from '../storage/db';import {getBlob} from '../storage/blob-store';import {loadBatch} from '../storage/content-repository';
export async function openContent(documentId:string,mode?:'reflow'|'fixed'){const document=await db.documents.get(documentId);if(!document)throw Error('Không tìm thấy truyện.');const id=document.activeRevisionId??document.pendingRevisionId;const revision=id?await db.revisions.get(id):undefined;if(!revision)return {document,revision:undefined,view:undefined};const view=revision.views.find(v=>v.mode===mode&&v.status!=='unavailable')??revision.views.find(v=>v.status!=='unavailable');return {document,revision,view};}
export {loadBatch as loadBlocks};
export function loadAsset(hash:string){return getBlob(hash);}
export function closeContent(){/* Reader owns and releases object URLs and PDF render tasks. */}
