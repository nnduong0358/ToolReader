export function ReaderToolbar({onOpen,onFullscreen}:{
 onOpen:(panel:'toc'|'search'|'bookmarks'|'settings')=>void;onFullscreen:()=>void;
}){
 return <nav class="reader-tools" aria-label="Điều khiển đọc">
  <button onClick={()=>onOpen('toc')}>Mục lục</button>
  <button onClick={()=>onOpen('search')}>Tìm kiếm</button>
  <button onClick={()=>onOpen('bookmarks')}>Dấu trang</button>
  <button onClick={()=>onOpen('settings')}>Aa Cài đặt</button>
  <button aria-label="Toàn màn hình" onClick={onFullscreen}>⛶</button>
 </nav>;
}
