import {useId,useState} from 'preact/hooks';
import type {RuleInput} from '../../storage/dictionary-repository';
import './rule-editor.css';
export function RuleEditor({initial,onSave,onCancel}:{initial?:Partial<RuleInput>;onSave:(value:RuleInput)=>Promise<unknown>;onCancel:()=>void}){
 const [value,setValue]=useState<RuleInput>({sourceText:'',replacementText:'',caseSensitive:false,wholeWord:true,enabled:true,...initial});
 const wholeWordHint=useId();
 const [showHint,setShowHint]=useState(false);
 const [error,setError]=useState('');const [saving,setSaving]=useState(false);
 const patch=(update:Partial<RuleInput>)=>setValue(v=>({...v,...update}));
 return <form class="stack" onSubmit={e=>{
  e.preventDefault();
  setSaving(true);
  void onSave(value).catch(error=>setError(String(error))).finally(()=>setSaving(false));
 }}>
  <label class="field">Từ gốc<input required value={value.sourceText} onInput={e=>patch({sourceText:e.currentTarget.value})}/></label>
  <label class="field">Thay bằng<input value={value.replacementText} onInput={e=>patch({replacementText:e.currentTarget.value})}/></label>
  <label class="row"><input type="checkbox" checked={value.caseSensitive} onChange={e=>patch({caseSensitive:e.currentTarget.checked})}/>Phân biệt hoa thường</label>
  <div class="row rule-word-option">
   <label class="row"><input type="checkbox" aria-describedby={wholeWordHint} checked={value.wholeWord}
    onChange={e=>patch({wholeWord:e.currentTarget.checked})}/>Chỉ khớp nguyên từ</label>
   <button type="button" class="rule-word-help" aria-label="Giải thích khớp nguyên từ"
    aria-controls={wholeWordHint} aria-expanded={showHint}
    onClick={()=>setShowHint(value=>!value)} onBlur={()=>setShowHint(false)}
    onKeyDown={e=>{if(e.key==='Escape')setShowHint(false);}}>?</button>
   <small class="rule-word-hint" id={wholeWordHint} hidden={!showHint}>
    Ví dụ “An” khớp “An,” và bỏ qua chữ “An” trong “Annie”.
   </small>
  </div>
  {error&&<p role="alert" class="notice error">{error}</p>}
  <div class="dialog-footer"><button type="button" onClick={onCancel}>Hủy</button><button type="submit" class="primary" disabled={saving}>Lưu quy tắc</button></div>
 </form>;
}
