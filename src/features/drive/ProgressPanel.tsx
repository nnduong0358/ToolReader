import type {ProgressStatus} from '../../sync/progress';

const numbers=new Intl.NumberFormat('vi-VN',{maximumFractionDigits:2});
function sizeText(offset:number,total:number){
 const scale=total>=1_000_000?1_000_000:total>=1_000?1_000:1;
 const unit=scale===1?'B':scale===1_000?'KB':'MB';
 return `${numbers.format(offset/scale)} / ${numbers.format(total/scale)} ${unit}`;
}

export function ProgressPanel({status}:{status:ProgressStatus}){
 const {title,unit,done,failed,total,step,offset,size,active}=status;
 const processed=done+failed;
 const percent=total?Math.floor(100*processed/total):0;
 return <section class="card stack" aria-label="Tiến độ đồng bộ">
  <div class="row" style={{justifyContent:'space-between'}}>
   <h2 class="section-title" style={{margin:0}}>{title}</h2>
   {total>0&&<strong>{percent}%</strong>}
  </div>
  {total>0?<div class="stack">
   {!!status.skipped&&<span>Đã bỏ qua {status.skipped} truyện đã xác minh trước đó.</span>}
   <progress aria-label="Đã xử lý" value={processed} max={total} style={{width:'100%',accentColor:'var(--accent)'}}/>
   <div class="row" aria-live="polite">
    <strong>Đã xử lý {processed}/{total} {unit}</strong>
    <span>Thành công {done}</span>
    <span>Còn lại {total-processed} {unit}</span>
    <span style={{color:failed?'var(--danger)':undefined}}>Thất bại {failed}</span>
   </div>
  </div>:active&&<progress aria-label="Đang đồng bộ" style={{width:'100%',accentColor:'var(--accent)'}}/>}
  <div class="row" style={{justifyContent:'space-between'}}>
   <span role="status">{step}</span>
   {offset!==undefined&&size!==undefined&&<strong>{sizeText(offset,size)}</strong>}
  </div>
  {offset!==undefined&&size!==undefined&&size>0&&
   <div class="progress-track" role="progressbar" aria-label={step} aria-valuemin={0} aria-valuemax={size} aria-valuenow={offset}>
    <span style={{width:`${100*offset/size}%`}}/>
   </div>}
 </section>;
}
