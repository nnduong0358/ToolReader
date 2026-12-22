import chardet from 'chardet';
import {decodeBytes,ENCODINGS} from './native';
const vi=/[ăâđêôơưáàảãạấầẩẫậắằẳẵặếềểễệốồổỗộớờởỡợứừửữựíìỉĩịúùủũụýỳỷỹỵéèẻẽẹóòỏõọ]/giu;
const han=/\p{Script=Han}/gu;
const common=/(?:\b|\s)(?:và|của|truyện|chương|tiếng|việt|không|người|được|một|đã|này|trước|phàm|diệp)(?=\b|\s|[.,!?])/giu;
export function encodingCandidates(bytes:Uint8Array):{encoding:string;score:number;preview:string}[]{
 const candidates=ENCODINGS.map(([encoding])=>{let preview='';try{preview=decodeBytes(bytes,encoding,true);}catch{return {encoding,score:-1000,preview:decodeBytes(bytes,encoding)};}
  const viet=preview.match(vi)?.length??0, chinese=preview.match(han)?.length??0, words=preview.match(common)?.length??0;
  const odd=preview.match(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\ufffd]/g)?.length??0;
  const alien=preview.match(/[ÃÂ¤¦¶·¸¨´µº¼¾]/g)?.length??0;
  const ascii=bytes.every(b=>b<128);const detector=chardet.detect(bytes);const label=detector?.toLowerCase();let score=words*16+viet*2+chinese*1.2-odd*20-alien*8;
  if(label===encoding||(label==='gb18030'&&encoding==='gb18030'))score+=12;
  if(encoding==='utf-8')score+=30;
  if((encoding==='utf-16le'||encoding==='utf-16be')&&bytes.length>4){let zero=0;for(let i=encoding==='utf-16le'?1:0;i<bytes.length;i+=2)if(bytes[i]===0)zero++;if(zero>bytes.length*.12)score+=50;else score-=35;}
  if(encoding==='viqr'&&ascii){const signs=preview.match(vi)?.length??0;if(signs>=2)score+=40+signs*3;else score-=40;}
  if(encoding==='tcvn3'||encoding==='vni'){if(ascii)score-=50;else if(viet>=2&&words>0)score+=10;}
  return {encoding,score,preview};});
 return candidates.sort((a,b)=>b.score-a.score);
}
export function detectEncoding(bytes:Uint8Array):string{
 if(bytes[0]===0xef&&bytes[1]===0xbb&&bytes[2]===0xbf)return 'utf-8';if(bytes[0]===0xff&&bytes[1]===0xfe)return 'utf-16le';if(bytes[0]===0xfe&&bytes[1]===0xff)return 'utf-16be';
 // Valid non-ASCII UTF-8 is a stronger indicator than statistical decoding.
 try{new TextDecoder('utf-8',{fatal:true}).decode(bytes,{stream:true});if(bytes.some(b=>b>=128)&&!bytes.includes(0))return 'utf-8';}catch{}
 return encodingCandidates(bytes)[0]?.encoding??'utf-8';
}
export async function previewEncodings(file:Blob){const bytes=new Uint8Array(await file.slice(0,16*1024).arrayBuffer());return encodingCandidates(bytes).map(c=>({...c,preview:c.preview.slice(0,650)}));}
