import {useEffect,useRef,useState} from 'preact/hooks';
import type {ContentRevision,ContentView} from '../../content/revision';
import type {ReadingAnchor} from '../../content/locators';
import type {ReplacementRule} from '../../storage/db';
import {SEARCH_WINDOW_SIZE,type SearchHit,type SearchRequest,type SearchResponse} from '../../content/projection/search';

const NO_RULES:ReplacementRule[]=[];
export function SearchPanel({revision,view,onNavigate,rules=NO_RULES}:{revision:ContentRevision;view:ContentView;onNavigate:(a:ReadingAnchor)=>void;rules?:ReplacementRule[]}){
 const [query,setQuery]=useState(''),[hits,setHits]=useState<SearchHit[]>([]),[count,setCount]=useState(0),[start,setStart]=useState(0),[selected,setSelected]=useState(-1),[loading,setLoading]=useState(false),[windowLoading,setWindowLoading]=useState(false),[error,setError]=useState('');
 const worker=useRef<Worker>();const pending=useRef<number>();const navigate=useRef(onNavigate);navigate.current=onNavigate;
 useEffect(()=>{
  setHits([]);setCount(0);setStart(0);setSelected(-1);setWindowLoading(false);setError('');pending.current=undefined;
  if(!query.trim()){setLoading(false);return;}
  setLoading(true);let active=true;
  const timer=window.setTimeout(()=>{
   if(!active)return;const instance=new Worker(new URL('../../workers/search.worker.ts',import.meta.url),{type:'module'});worker.current=instance;
   instance.onmessage=(event:MessageEvent<SearchResponse>)=>{
    if(!active)return;const message=event.data;
    if(message.type==='progress'||message.type==='done'){setHits(message.hits);setCount(message.count);if(message.type==='done')setLoading(false);}
    else if(message.type==='window'){setHits(message.hits);setStart(message.start);setWindowLoading(false);const index=pending.current;pending.current=undefined;if(index!==undefined){const hit=message.hits[index-message.start];if(hit){setSelected(index);navigate.current(hit.anchor);}}}
    else{setError(message.message);setLoading(false);setWindowLoading(false);}
   };
   instance.onerror=event=>{if(active){setError(event.message||'Không thể tìm kiếm tài liệu.');setLoading(false);setWindowLoading(false);}};
   instance.postMessage({type:'start',query:{revisionId:revision.id,viewId:view.id,sourceHash:revision.sourceHash,batchCount:view.batchCount,blockCount:view.blockCount,query:query.trim(),rules}} satisfies SearchRequest);
  },180);
  return()=>{active=false;clearTimeout(timer);worker.current?.terminate();worker.current=undefined;};
 },[query,revision.id,view.id,view.batchCount,rules]);
 function select(index:number){const hit=hits[index-start];if(hit){setSelected(index);onNavigate(hit.anchor);return;}if(loading||!worker.current)return;pending.current=index;setWindowLoading(true);worker.current.postMessage({type:'window',start:Math.floor(index/SEARCH_WINDOW_SIZE)*SEARCH_WINDOW_SIZE} satisfies SearchRequest);}
 return <div class="stack"><input aria-label="Tìm nội dung" placeholder="Tìm từ hoặc cụm từ…" value={query} onInput={e=>setQuery(e.currentTarget.value)}/><div class="row"><span class="muted">{loading?`Đang tìm… ${count} kết quả`:`${count} kết quả`}{selected>=0&&` · ${selected+1}/${count}`}</span><button aria-label="Kết quả trước" disabled={!count||loading||windowLoading} onClick={()=>select(selected<0?count-1:(selected-1+count)%count)}>←</button><button aria-label="Kết quả sau" disabled={!count||loading||windowLoading} onClick={()=>select((selected+1)%count)}>→</button></div>{error&&<p class="notice error" role="alert">{error}</p>}{hits.map((hit,index)=><button key={start+index} class={`toc-item ${selected===start+index?'selected':''}`} onClick={()=>select(start+index)}>{hit.snippet}</button>)}</div>;
}
