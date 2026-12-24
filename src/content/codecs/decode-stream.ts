import {decodeBytes} from './native';
import {isLegacy} from './vietnamese-legacy';

function safeSplit(data:Uint8Array,start:number,end:number,encoding:string){
 if(encoding==='utf-8'){while(end>start&&(data[end]&0xc0)===0x80)end--;return end;}
 if(encoding==='utf-16le'||encoding==='utf-16be'){
  const value=encoding==='utf-16le'?data[end-2]|data[end-1]<<8:data[end-2]<<8|data[end-1];
  return value>=0xd800&&value<=0xdbff?end-2:end;
 }
 if(encoding==='gb18030'||encoding==='big5'){
  // Start at a known character boundary, stopping before an incomplete pair or
  // GB18030 four-byte sequence. ASCII bytes inside these sequences are data.
  let position=start;
  while(position<end){const lead=data[position];let size=1;if(lead>=0x81&&lead<=0xfe){const next=data[position+1];if(encoding==='gb18030'&&next>=0x30&&next<=0x39)size=4;else if(next>=0x40&&next<=0xfe&&next!==0x7f)size=2;}if(position+size>end)break;position+=size;}
  return position;
 }
 return end;
}

/** Read bounded byte chunks, maintaining line boundary and exact source ranges. */
export async function* decodeLines(file:Blob,encoding:string){
 const utf16=encoding.startsWith('utf-16'),unit=utf16?2:1;let carry=new Uint8Array(0),offset=0,decodedStart=0;
 const decoder=isLegacy(encoding)?undefined:new TextDecoder(encoding,{ignoreBOM:true});
 const decode=(bytes:Uint8Array)=>decoder?decoder.decode(bytes).normalize('NFC'):decodeBytes(bytes,encoding);
 const CHUNK=128*1024,maxLine=256*1024;
 for(let pos=0;pos<file.size;pos+=CHUNK){
  const next=new Uint8Array(await file.slice(pos,pos+CHUNK).arrayBuffer());const data=new Uint8Array(carry.length+next.length);data.set(carry);data.set(next,carry.length);let start=0;
  for(let i=0;i+unit<=data.length;i+=unit){
   const newline=utf16?(encoding==='utf-16le'?data[i]===10&&data[i+1]===0:data[i]===0&&data[i+1]===10):data[i]===10;
   if(newline||i-start>=maxLine){const end=newline?i+unit:safeSplit(data,start,i,encoding);if(end<=start)continue;let text=decode(data.subarray(start,end)).replace(/\r?\n$/,'');if(offset+start===0)text=text.replace(/^\uFEFF/,'');yield {text,byteStart:offset+start,byteEnd:offset+end,decodedStart};decodedStart+=text.length+(newline?1:0);start=end;i=end-unit;}
  }
  offset+=start;carry=data.slice(start);
 }
 if(carry.length){let text=decode(carry);if(offset===0)text=text.replace(/^\uFEFF/,'');yield {text,byteStart:offset,byteEnd:offset+carry.length,decodedStart};}
}
