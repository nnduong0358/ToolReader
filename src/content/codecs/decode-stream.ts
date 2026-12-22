import {decodeBytes} from './native';
/** Read bounded byte chunks, maintaining line boundary and exact source ranges. */
export async function* decodeLines(file:Blob,encoding:string){
 const utf16=encoding.startsWith('utf-16');const unit=utf16?2:1;let carry=new Uint8Array(0);let offset=0;let decodedStart=0;
 const CHUNK=128*1024;const maxLine=256*1024;
 for(let pos=0;pos<file.size;pos+=CHUNK){const next=new Uint8Array(await file.slice(pos,pos+CHUNK).arrayBuffer());const data=new Uint8Array(carry.length+next.length);data.set(carry);data.set(next,carry.length);let start=0;
  for(let i=0;i+unit<=data.length;i+=unit){const newline=utf16?(encoding==='utf-16le'?data[i]===10&&data[i+1]===0:data[i]===0&&data[i+1]===10):data[i]===10;if(newline||i-start>=maxLine){let end=newline?i+unit:i;if(!newline&&!utf16&&encoding==='utf-8')while(end>start&&(data[end]&0xc0)===0x80)end--;if(end<=start)continue;const bytes=data.subarray(start,end);let text=decodeBytes(bytes,encoding).replace(/\r?\n$/,'');if(offset+start===0)text=text.replace(/^\uFEFF/,'');yield {text,byteStart:offset+start,byteEnd:offset+end,decodedStart};decodedStart+=text.length+1;start=end;i=end-unit;}}
  offset+=start;carry=data.slice(start);
 }
 if(carry.length){const text=decodeBytes(carry,encoding).replace(/^\uFEFF/,'');yield {text,byteStart:offset,byteEnd:offset+carry.length,decodedStart};}
}
