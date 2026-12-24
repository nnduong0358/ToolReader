import {db,type ReadingState} from './db';
import type {ReadingAnchor} from '../content/locators';

export async function saveReading(documentId:string,anchor:ReadingAnchor,ratio:number,capturedAt=Date.now()){
 const progressRatio=Math.min(1,Math.max(0,ratio));
 await db.transaction('rw',db.reading,db.meta,async()=>{
  const key=`reading-checkpoint:${documentId}`;const latest=await db.meta.get(key);
  if(typeof latest?.value==='number'&&latest.value>capturedAt)return;const old=await db.reading.get(documentId);
  const state:ReadingState={documentId,anchor,progressRatio,status:progressRatio>=.999?'finished':'reading',updatedAt:capturedAt,revisionHeads:old?.revisionHeads};
  await db.reading.put(state);await db.meta.put({key,value:capturedAt});
 });
}
