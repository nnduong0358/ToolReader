import type {DocumentRecord} from '../../storage/document-model';import type {ReadingState} from '../../storage/db';
export type LibrarySort='recent'|'added'|'name'|'progress';
export function filterDocuments(documents:DocumentRecord[],states:ReadingState[],options:{query:string;format:string;group:string;status:string;sort:LibrarySort}){
 const progress=new Map(states.map(s=>[s.documentId,s.progressRatio]));const query=options.query.normalize('NFC').toLocaleLowerCase('vi');
 const filtered=documents.filter(d=>d.displayName.normalize('NFC').toLocaleLowerCase('vi').includes(query)&&(options.format==='all'||d.format===options.format)&&(options.group==='all'||(options.group==='none'?!d.groupIds.length:d.groupIds.includes(options.group)))&&(options.status==='all'||(options.status==='unread'?!progress.get(d.id):options.status==='reading'?(progress.get(d.id)??0)>0&&(progress.get(d.id)??0)<.999:(progress.get(d.id)??0)>=.999)));
 return filtered.sort((a,b)=>options.sort==='name'?a.displayName.localeCompare(b.displayName,'vi'):options.sort==='progress'?(progress.get(b.id)??0)-(progress.get(a.id)??0):options.sort==='recent'?b.lastOpenedAt-a.lastOpenedAt:b.addedAt-a.addedAt);
}
