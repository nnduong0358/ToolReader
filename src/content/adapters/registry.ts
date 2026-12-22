import type {DocumentFormat} from '../../storage/document-model';
import {ContentError} from '../errors';
import type {DocumentAdapter} from './adapter';
const extensions:Record<string,DocumentFormat>={txt:'txt',doc:'doc',docx:'docx',pdf:'pdf',epub:'epub',md:'md',markdown:'md',html:'html',htm:'html',mobi:'mobi',azw3:'azw3',rtf:'rtf',odt:'odt',fb2:'fb2'};
export function detectFormat(name:string):DocumentFormat {const extension=name.split('.').at(-1)?.toLowerCase()??'';const format=extensions[extension];if(!format)throw new ContentError('UNSUPPORTED_FORMAT','Định dạng tệp chưa được hỗ trợ.');return format;}
export async function inspectSource(file:Blob,name:string){const format=detectFormat(name);if(!file.size)throw new ContentError('INVALID_FILE','Tệp trống.');const bytes=new Uint8Array(await file.slice(0,8).arrayBuffer());if(format==='pdf'&&new TextDecoder().decode(bytes).slice(0,5)!=='%PDF-')throw new ContentError('INVALID_FILE','Tệp PDF không hợp lệ.');if(['docx','epub','odt'].includes(format)&&!(bytes[0]===80&&bytes[1]===75))throw new ContentError('INVALID_FILE','Tệp nén không hợp lệ.');return {format,size:file.size,needsEngine:['doc','rtf','odt'].includes(format)};}
export const adapterLoaders:Partial<Record<DocumentFormat,()=>Promise<DocumentAdapter>>>={txt:()=>import('./txt').then(m=>m.txtAdapter)};
export async function loadAdapter(format:DocumentFormat):Promise<DocumentAdapter>{const loader=adapterLoaders[format];if(!loader)throw new ContentError('UNSUPPORTED_FORMAT',`Chưa có bộ đọc ${format.toUpperCase()}.`);return loader();}
