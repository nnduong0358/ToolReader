import type {DocumentAdapter} from './adapter';
import {detectEncoding} from '../codecs/detect';
import {decodeLines} from '../codecs/decode-stream';
import {isChapterHeading} from '../normalize/toc';

export const txtAdapter:DocumentAdapter={async parse(input,sink){
 const sample=new Uint8Array(await input.file.slice(0,65536).arrayBuffer());
 const encoding=input.encoding??detectEncoding(sample);
 sink.setEncoding(encoding);sink.view('reflow','reflow',{text:true,reflow:true,search:true});
 // Longer TXT files use bounded groups of adjacent lines. Headings remain distinct,
 // and the exact byte interval is retained for recovery of the reading position.
 const grouped=input.file.size>1024*1024;
 let pending:string[]=[],pendingLength=0,byteStart=0,byteEnd=0,decodedStart=0,lastProgress=0;
 async function emit(text:string,begin:number,end:number,decoded:number,heading=false){
  let offset=0;do{let limit=Math.min(text.length,offset+24000);if(limit<text.length&&text.charCodeAt(limit-1)>=0xd800&&text.charCodeAt(limit-1)<=0xdbff)limit--;await sink.block('reflow',{kind:'text',role:heading&&offset===0?'heading':'paragraph',headingLevel:heading&&offset===0?1:undefined,text:text.slice(offset,limit),source:{kind:'txt',byteStart:begin,byteEnd:end,decodedStart:decoded+offset},groupId:`line-${begin}`,paragraphPart:offset===0&&limit===text.length?'whole':offset===0?'start':limit===text.length?'end':'middle'});offset=limit;}while(offset<text.length);
 }
 async function flush(){if(!pending.length)return;await emit(pending.join('\n'),byteStart,byteEnd,decodedStart);pending=[];pendingLength=0;}
 for await(const line of decodeLines(input.file,encoding)){
  const heading=isChapterHeading(line.text);
  if(!grouped||heading||line.text.length>4096){await flush();await emit(line.text,line.byteStart,line.byteEnd,line.decodedStart,heading);}else{if(pendingLength+line.text.length>4096)await flush();if(!pending.length){byteStart=line.byteStart;decodedStart=line.decodedStart;}pending.push(line.text);pendingLength+=line.text.length+1;byteEnd=line.byteEnd;}
  const ratio=line.byteEnd/input.file.size;if(ratio-lastProgress>.01){sink.progress(ratio);lastProgress=ratio;}
 }
 await flush();sink.progress(1);
}};
export default txtAdapter;
