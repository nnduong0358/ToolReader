import type {DocumentShelf} from '../../storage/document-model';

export const shelfLabels:Record<DocumentShelf,string>={
 main:'Danh sách chính',
 read:'Đã đọc',
 archived:'Lưu trữ',
 dropped:'Bỏ truyện',
};

export function DocumentShelfLabel({shelf}:{shelf:DocumentShelf}){
 if(shelf==='main')return null;
 return <span class={`document-shelf-label document-shelf-${shelf}`}>{shelfLabels[shelf]}</span>;
}
