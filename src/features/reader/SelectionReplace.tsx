import {useEffect,useState} from 'preact/hooks';
import type {ReplacementRule} from '../../storage/db';
import {QuickReplace} from './QuickReplace';
import {captureSelection,sourceSelection,type ReaderSelection} from './selection-source';

const TRIGGER_SIZE=36;
const EDGE_GAP=8;

function selectionPosition(range:Range){
 const node=range.startContainer;
 const scroll=(node instanceof Element?node:node.parentElement)?.closest('.reader-scroll');
 const bounds=scroll?.getBoundingClientRect();
 if(!bounds)return;
 const top=Math.max(bounds.top,0);
 const bottom=Math.min(bounds.bottom,window.innerHeight);
 const rect=Array.from(range.getClientRects()).reverse().find(
  rect=>rect.width>0&&rect.bottom>top&&rect.top<bottom,
 );
 if(!rect)return;
 const x=Math.min(window.innerWidth-TRIGGER_SIZE-EDGE_GAP,Math.max(EDGE_GAP,rect.right+4));
 const y=rect.bottom+TRIGGER_SIZE+EDGE_GAP<=bottom?rect.bottom+4:
  Math.max(top+EDGE_GAP,rect.top-TRIGGER_SIZE-4);
 return {x,y};
}

export function SelectionReplace({documentId,revisionId,viewId,rules}:{
 documentId:string;revisionId:string;viewId:string;rules:ReplacementRule[];
}){
 const [trigger,setTrigger]=useState<{selection:ReaderSelection;x:number;y:number}>();
 const [popup,setPopup]=useState<{selection:string;x:number;y:number}>();
 useEffect(()=>{
  if(popup)return;
  let frame=0;
  const update=()=>{
   const selection=window.getSelection();
   const captured=captureSelection(selection);
   const point=captured&&selection?selectionPosition(selection.getRangeAt(0)):undefined;
   setTrigger(captured&&point?{selection:captured,...point}:undefined);
  };
  const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(update);};
  document.addEventListener('selectionchange',schedule);
  window.addEventListener('scroll',schedule,true);
  window.addEventListener('resize',schedule);
  update();
  return ()=>{
   cancelAnimationFrame(frame);
   document.removeEventListener('selectionchange',schedule);
   window.removeEventListener('scroll',schedule,true);
   window.removeEventListener('resize',schedule);
  };
 },[popup]);

 function open(){
  if(!trigger)return;
  const {selection,x,y}=trigger;
  setTrigger(undefined);
  window.getSelection()?.removeAllRanges();
  void sourceSelection(selection,revisionId,viewId,rules)
   .catch(()=>selection.text).then(selection=>setPopup({selection,x,y}));
 }

 return popup?<QuickReplace documentId={documentId} {...popup} onClose={()=>setPopup(undefined)}/>:
  trigger?<button class="reader-selection-trigger" style={{left:trigger.x,top:trigger.y}}
   aria-label="Đổi từ nhanh" title="Đổi từ nhanh" onPointerDown={e=>e.preventDefault()} onClick={open}>
   <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 8h15m-4-4 4 4-4 4M20 16H5m4-4-4 4 4 4"/>
   </svg>
  </button>:null;
}
