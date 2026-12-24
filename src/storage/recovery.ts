import {db} from './db';
import {abandonStage,discardImportJob} from './staging';
export async function recoverStages(now=Date.now()){
 const stale=(await db.stages.where('state').equals('writing').toArray()).filter(stage=>stage.leaseUntil<now);
 for(const stage of stale){const job=await db.jobs.get(stage.ownerJobId);if(!job||!await discardImportJob(job.id,'failed','Lần nhập trước bị gián đoạn.',now))await abandonStage(stage.id,now);}
}
