// The drive-library lock serializes these jobs per account. Keep progress in the
// tab so navigating away from the Drive page does not lose the current step.
export type FileProgress=(step:string,offset?:number,size?:number)=>void;
export interface ProgressStatus {
 skipped?:number; title:string; unit:'truyện'|'tệp'; total:number; done:number; failed:number;
 step:string; offset?:number; size?:number; active:boolean;
}
const states=new Map<string,ProgressStatus>();
const listeners=new Set<()=>void>();
export function watchProgress(fn:()=>void){
 listeners.add(fn);
 return ()=>{listeners.delete(fn);};
}
export function currentProgress(account?:string){
 return account?states.get(account):undefined;
}
export class DriveProgress {
 private status:ProgressStatus={title:'Đồng bộ thư viện',unit:'truyện',total:0,done:0,failed:0,step:'',active:true};
 constructor(private account:string){}
 private update(patch:Partial<ProgressStatus>){
  this.status={...this.status,offset:undefined,size:undefined,...patch};
  states.set(this.account,this.status);
  for(const notify of listeners)notify();
 }
 step:FileProgress=(step,offset,size)=>this.update({step,offset,size});
 batch(title:string,total:number,unit:ProgressStatus['unit']='truyện',skipped=0){
  if(total)this.update({title,total,skipped,unit,done:0,failed:0,step:'Đang chuẩn bị…'});
 }
 complete(ok=true){
  if(ok)this.update({done:this.status.done+1,step:'Đã xử lý'});
  else this.update({failed:this.status.failed+1,step:'Xử lý thất bại'});
 }
 finish(step:string){
  this.update({active:false,step});
 }
}
