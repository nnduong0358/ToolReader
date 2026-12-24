import {useEffect,useLayoutEffect,useRef,useState} from 'preact/hooks';
import {db,type ReplacementRule} from '../../storage/db';
import {useLive} from '../../storage/use-live';
import {dictionaryId,saveRule} from '../../storage/dictionary-repository';
import {RuleEditor} from '../dictionary/RuleEditor';
export function QuickReplace({documentId,selection,x,y,onClose}:{
 documentId:string;selection:string;x:number;y:number;onClose:()=>void;
}){
 const popup=useRef<HTMLElement>(null);
 const [scope,setScope]=useState(dictionaryId(documentId));
 const loaded=useLive(async()=>({scope,rules:await db.rules.where('dictionaryId').equals(scope).toArray()}),[scope],undefined as {scope:string;rules:ReplacementRule[]}|undefined);
 const normalized=selection.normalize('NFC');
 const existing=loaded?.scope===scope?loaded.rules.filter(rule=>!rule.deleted).sort((a,b)=>Number(b.enabled)-Number(a.enabled)).find(rule=>rule.caseSensitive?rule.sourceText===normalized:rule.sourceText.toLocaleLowerCase('vi')===normalized.toLocaleLowerCase('vi')):undefined;
 useLayoutEffect(()=>{
  const element=popup.current;
  if(!element)return;
  const viewport=window.visualViewport;
  function place(){
   if(!element)return;
   const gap=8;
   const left=viewport?.offsetLeft??0;
   const top=viewport?.offsetTop??0;
   const width=viewport?.width??window.innerWidth;
   const height=viewport?.height??window.innerHeight;
   element.style.maxWidth=`${width-2*gap}px`;
   element.style.maxHeight=`${height-2*gap}px`;
   const {width:popupWidth,height:popupHeight}=element.getBoundingClientRect();
   element.style.left=`${Math.max(left+gap,Math.min(x,left+width-popupWidth-gap))}px`;
   const below=y+36+gap;
   const preferred=below+popupHeight<=top+height-gap?below:y-popupHeight-gap;
   element.style.top=`${Math.max(top+gap,Math.min(preferred,top+height-popupHeight-gap))}px`;
  }
  const observer=new ResizeObserver(place);
  observer.observe(element);
  window.addEventListener('resize',place);
  viewport?.addEventListener('resize',place);
  viewport?.addEventListener('scroll',place);
  place();
  element.focus({preventScroll:true});
  return ()=>{
   observer.disconnect();
   window.removeEventListener('resize',place);
   viewport?.removeEventListener('resize',place);
   viewport?.removeEventListener('scroll',place);
  };
 },[x,y]);

 useEffect(()=>{
  const dismiss=(event:PointerEvent)=>{if(event.target instanceof Node&&!popup.current?.contains(event.target))onClose();};
  const escape=(event:KeyboardEvent)=>{if(event.key==='Escape')onClose();};
  document.addEventListener('pointerdown',dismiss);
  document.addEventListener('keydown',escape);
  return ()=>{
   document.removeEventListener('pointerdown',dismiss);
   document.removeEventListener('keydown',escape);
  };
 },[onClose]);

 return <section ref={popup} class="quick-replace-popover stack" role="dialog" aria-label="Đổi từ nhanh" tabIndex={-1}>
  <h2>Đổi từ nhanh</h2>
  <label class="field">Phạm vi
   <select value={scope} onChange={e=>setScope(e.currentTarget.value)}>
    <option value={dictionaryId(documentId)}>Truyện này</option>
    <option value="global">Từ điển chung</option>
   </select>
  </label>
  {loaded?.scope===scope?<RuleEditor key={`${scope}:${existing?.id??'new'}`}
   initial={existing?{...existing,enabled:true}:{sourceText:selection}} onCancel={onClose}
   onSave={async value=>{await saveRule(scope,value,existing?.id);onClose();}}/>:
   <p class="muted">Đang mở từ điển…</p>}
 </section>;
}
