import type {TableOfContentsEntry} from '../../content/revision';
import type {ReadingAnchor} from '../../content/locators';
export function activeTocIndex(entries:TableOfContentsEntry[],anchor?:ReadingAnchor){
 const order=Number(anchor?.blockId?.split('-').at(-1)??0);
 let active=0;
 for(let index=0;index<entries.length;index++){
  const entry=entries[index];
  if(entry.order>order||(entry.order===order&&(entry.targetAnchor.textOffset??0)>(anchor?.textOffset??0)))break;
  active=index;
 }
 return active;
}
export function TocPanel({entries,anchor,onNavigate}:{entries:TableOfContentsEntry[];anchor?:ReadingAnchor;onNavigate:(a:ReadingAnchor)=>void}){
 const active=activeTocIndex(entries,anchor);
 return <div class="stack">{entries.length?<><div class="row"><button disabled={active===0} onClick={()=>onNavigate(entries[active-1].targetAnchor)}>← Chương trước</button><button disabled={active===entries.length-1} onClick={()=>onNavigate(entries[active+1].targetAnchor)}>Chương sau →</button></div>{entries.map((item,index)=><button key={item.id} aria-current={index===active?'location':undefined} class={`toc-item ${index===active?'selected':''}`} style={{paddingLeft:`${12+(item.level-1)*12}px`}} onClick={()=>onNavigate(item.targetAnchor)}>{item.label}</button>)}</>:<p class="muted">Tài liệu không có mục lục.</p>}</div>;
}
