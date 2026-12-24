import {BlobReader,ZipReader,type FileEntry} from '@zip.js/zip.js';
import {ContentError} from '../errors';
export function safePath(path:string):string {const decoded=decodeURIComponent(path.replace(/\\/g,'/'));if(decoded.startsWith('/')||/^[A-Za-z]:/.test(decoded))throw new ContentError('INVALID_FILE','Đường dẫn tài nguyên không hợp lệ');const out:string[]=[];for(const item of decoded.split('/')){if(item==='..'){if(!out.length)throw new ContentError('INVALID_FILE','Đường dẫn vượt thư mục tài liệu');out.pop();}else if(item!=='.'&&item)out.push(item);}return out.join('/');}
export function resolvePath(base:string,target:string):string {const path=target.split('#')[0];if(path.startsWith('/'))return safePath(path.slice(1));return safePath(`${base.slice(0,Math.max(0,base.lastIndexOf('/')+1))}${path}`);}
export class Archive {private reader:ZipReader<Blob>;private entries=new Map<string,FileEntry>();constructor(blob:Blob){this.reader=new ZipReader(new BlobReader(blob),{useWebWorkers:false});}
 async open(){const entries=await this.reader.getEntries();if(entries.length>100000)throw new ContentError('INVALID_FILE','Tài liệu có quá nhiều thành phần');let sum=0;for(const e of entries){if(e.directory)continue;if(decodeURIComponent(e.filename).split(/[\\/]/).includes('..'))throw Error('Đường dẫn ZIP không hợp lệ');const key=safePath(e.filename);if(this.entries.has(key))throw Error('Tài liệu có đường dẫn trùng');sum+=e.uncompressedSize;if(e.uncompressedSize>512*1024*1024||sum>2*1024*1024*1024)throw Error('Tài liệu giải nén quá lớn');this.entries.set(key,e);}return this;}
 has(path:string){return this.entries.has(path);} names(){return [...this.entries.keys()];}
 async text(path:string){const e=this.entries.get(path);if(!e)throw new ContentError('RESOURCE_MISSING',`Thiếu thành phần ${path}`);if(e.uncompressedSize>64*1024*1024)throw Error('XML quá lớn');return (await this.blob(path)).text();}
 async blob(path:string,mime='application/octet-stream'){
  const entry=this.entries.get(path);if(!entry)throw new ContentError('RESOURCE_MISSING',`Thiếu tài nguyên ${path}`);
  let size=0;const chunks:Uint8Array<ArrayBuffer>[]=[];
  const writer=new WritableStream<Uint8Array>({write(chunk){size+=chunk.byteLength;if(size>entry.uncompressedSize)throw Error('Kích thước giải nén vượt manifest');chunks.push(new Uint8Array(chunk));}});
  await entry.getData(writer,{checkSignature:true,useWebWorkers:false});
  if(size!==entry.uncompressedSize)throw Error('Kích thước tài nguyên không khớp');return new Blob(chunks,{type:mime});
 }
 async close(){await this.reader.close();}
}
export function mimeFor(path:string){const ext=path.split('.').at(-1)?.toLowerCase();return ({png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',svg:'image/svg+xml',bmp:'image/bmp',tif:'image/tiff',tiff:'image/tiff',emf:'image/emf',wmf:'image/wmf',pdf:'application/pdf'} as Record<string,string>)[ext??'']??'application/octet-stream';}
