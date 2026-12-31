import {useEffect,useRef,useState} from 'preact/hooks';
import {getPreferences,setPreferences,resetPreferences} from '../../storage/preferences-repository';
import {DEFAULT_PREFERENCES,MAX_WORDS_PER_PAGE,READER_THEMES,readerColors,type Preferences} from './preferences-model';
import {useLive} from '../../storage/use-live';
import type {ReadingPreferences} from '../../storage/db';
export function SettingsPanel({onChange,fixedLayout=false}:{documentId?:string;onChange?:()=>void;globalOnly?:boolean;fixedLayout?:boolean}){
 const prefs=useLive(()=>getPreferences(),[],DEFAULT_PREFERENCES as Preferences);
 const [wordsDraft,setWordsDraft]=useState(String(prefs.wordsPerPage));
 const wordsFocused=useRef(false);
 useEffect(()=>{
  if(!wordsFocused.current)setWordsDraft(String(prefs.wordsPerPage));
 },[prefs.wordsPerPage]);
 const {paper,ink}=readerColors(prefs);
 function patch(value:Partial<ReadingPreferences>){void setPreferences(undefined,value).then(()=>onChange?.());}
 function commitWords(raw:string,restoreInvalid=false){
  const trimmed=raw.trim();
  const parsed=Number(trimmed);
  if(trimmed!==''&&Number.isFinite(parsed)&&parsed>=1){
   const next=Math.min(MAX_WORDS_PER_PAGE,Math.floor(parsed));
   setWordsDraft(String(next));
   if(next!==prefs.wordsPerPage)patch({wordsPerPage:next});
  }else if(restoreInvalid){
   setWordsDraft(String(prefs.wordsPerPage));
  }
 }
 return <section class="settings-panel stack">
  <h3>Giao diện</h3>
  <div class="theme-options">
   {([['light','Sáng'],['sepia','Sepia'],['dark','Tối']] as const).map(([value,label])=>
    <button class={`theme-swatch ${value} ${prefs.theme===value?'selected':''}`}
     style={{background:READER_THEMES[value].paper,color:READER_THEMES[value].ink}}
     onClick={()=>patch({theme:value,backgroundColor:'',textColor:''})}><span>Aa</span>{label}</button>)}
  </div>
  <div class="row">
   <label class="field">Màu chữ<input aria-label="Màu chữ" type="color" value={ink} onInput={e=>patch({textColor:e.currentTarget.value})}/></label>
   <label class="field">Màu nền<input aria-label="Màu nền" type="color" value={paper} onInput={e=>patch({backgroundColor:e.currentTarget.value})}/></label>
  </div>
  <h3>Văn bản</h3>
  <label class="field">Phông chữ
   <select disabled={fixedLayout} value={prefs.fontFamily} onChange={e=>patch({fontFamily:e.currentTarget.value})}>
    <option value={DEFAULT_PREFERENCES.fontFamily}>Georgia</option>
    <option value="Arial, sans-serif">Arial</option>
    <option value="sans-serif">Sans-serif (không chân)</option>
    <option value="system-ui, sans-serif">Hệ thống</option>
    <option value="'Times New Roman', serif">Times New Roman</option>
    <option value="'Noto Serif CJK SC', serif">Noto Serif CJK</option>
   </select>
  </label>
  <label class="field">Cỡ chữ <span class="range-value">{prefs.fontSize}px</span><input aria-label="Cỡ chữ" disabled={fixedLayout} type="range" min="12" max="44" value={prefs.fontSize} onInput={e=>patch({fontSize:+e.currentTarget.value})}/></label>
  <label class="field">Giãn dòng <span class="range-value">{prefs.lineHeight.toFixed(2)}</span><input disabled={fixedLayout} type="range" min="1.2" max="3" step=".05" value={prefs.lineHeight} onInput={e=>patch({lineHeight:+e.currentTarget.value})}/></label>
  <label class="field">Khoảng cách đoạn<input disabled={fixedLayout} type="range" min="0" max="3" step=".1" value={prefs.paragraphSpacing} onInput={e=>patch({paragraphSpacing:+e.currentTarget.value})}/></label>
  <label class="field">Chiều rộng vùng đọc<input type="range" min="320" max="1500" step="20" value={prefs.contentWidth} onInput={e=>patch({contentWidth:+e.currentTarget.value})}/></label>
  <label class="field">Căn lề<select disabled={fixedLayout} value={prefs.alignment} onChange={e=>patch({alignment:e.currentTarget.value as Preferences['alignment']})}><option value="left">Trái</option><option value="justify">Căn đều</option><option value="center">Giữa</option></select></label>
  <h3>Chế độ đọc</h3>
  {fixedLayout&&<p class="muted">Trang PDF gốc giữ bố cục của tài liệu. Chuyển sang đọc văn bản để phân trang theo số từ.</p>}
  <div class="segmented"><button disabled={fixedLayout} class={prefs.mode==='scroll'?'selected':''} onClick={()=>patch({mode:'scroll'})}>Cuộn liên tục</button><button disabled={fixedLayout} class={prefs.mode==='paged'?'selected':''} onClick={()=>patch({mode:'paged'})}>Phân trang</button></div>
  <label class="field">Số từ mỗi trang<input aria-label="Số từ mỗi trang" disabled={fixedLayout} type="number" min="1" max={MAX_WORDS_PER_PAGE} value={wordsDraft} onFocus={()=>{wordsFocused.current=true;}} onInput={e=>setWordsDraft(e.currentTarget.value)} onChange={e=>commitWords(e.currentTarget.value)} onBlur={e=>{wordsFocused.current=false;commitWords(e.currentTarget.value,true);}}/></label>
  <button onClick={()=>void resetPreferences().then(()=>onChange?.())}>Khôi phục mặc định</button>
 </section>;
}
