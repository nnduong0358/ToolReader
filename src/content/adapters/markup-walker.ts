import {parseFragment,serializeOuter,type DefaultTreeAdapterMap} from 'parse5';
import type {AdapterSink,ParseInput} from './adapter';import {resolveImage} from './resource-resolver';import type {Archive} from './archive-reader';import type {TextRun} from '../model';import {safeHref} from '../model';import {isChapterHeading} from '../normalize/toc';
type Node=DefaultTreeAdapterMap['childNode'];type Element=DefaultTreeAdapterMap['element'];
const skip=new Set(['script','style','iframe','object','embed','link','meta','noscript','audio','video','canvas','form','input','button']);
const blockTags=new Set(['p','div','section','article','main','aside','li','blockquote','pre','td','th','figcaption','h1','h2','h3','h4','h5','h6']);
const isElement=(node:Node):node is Element=>'tagName' in node;
export interface AuthoredHeading {fragment:string;label:string;level:number}
export async function parseMarkup(markup:string,resourcePath:string,input:ParseInput,sink:AdapterSink,archive?:Archive,trustedBlobResources=false,headings:AuthoredHeading[]=[]){
  for(const heading of headings)if(!heading.fragment)sink.chapter?.('reflow',heading.label,heading.level);
  const root=parseFragment(markup);let nextGroup=0;let group=`${resourcePath}:${nextGroup}`;let buffer='';let runs:TextRun[]=[];let depth=0;let heading:number|undefined;let role:'paragraph'|'list-item'|'quote'|'preformatted'|'caption'|'table-cell'='paragraph';let index=0;
  const locator=()=>({kind:'markup' as const,resourcePath,nodePath:`${group}/${index++}`});
  async function flush(){if(!buffer.trim()&&!buffer.includes('\n')){buffer='';runs=[];return;}const text=buffer.replace(/\u00a0/g,' ');const title=heading??(isChapterHeading(text)?1:undefined);await sink.block('reflow',{kind:'text',source:locator(),groupId:group,text,role:title?'heading':role,headingLevel:title,layout:{flow:'inline'},runs});buffer='';runs=[];}
  async function newGroup(){await flush();group=`${resourcePath}:${++nextGroup}`;}
  async function walk(node:Node,style:Omit<TextRun,'start'|'end'>={}):Promise<void>{
    if(++depth>300)throw Error('Nội dung HTML lồng quá sâu');
    try{
      if(node.nodeName==='#text'&&'value' in node){const text=role==='preformatted'?node.value:node.value.replace(/\s+/g,' ');const start=buffer.length;buffer+=text;if((style.bold||style.italic||style.underline||style.href)&&text)runs.push({...style,start,end:buffer.length});return;}
      if(!isElement(node))return;const tag=node.tagName;if(skip.has(tag))return;const value=(key:string)=>node.attrs.find(a=>a.name===key)?.value;
      const fragment=value('id')??value('name');if(fragment){const authored=headings.filter(item=>item.fragment===fragment);if(authored.length){await flush();for(const item of authored)sink.chapter?.('reflow',item.label,item.level);}}
      if(tag==='svg'&&!node.childNodes.some(child=>isElement(child)&&child.tagName==='image')){await flush();const svg=new Blob([serializeOuter(node)],{type:'image/svg+xml'});const hash=await sink.asset(svg,resourcePath);await sink.block('reflow',{kind:'image',source:locator(),groupId:group,layout:{flow:'inline'},status:'ready',asset:{kind:'stored',hash}});return;}
      if(tag==='img'||tag==='image'){await flush();let blob:Blob|undefined;const ref=value('src')??value('href')??'';try{if(trustedBlobResources&&ref.startsWith('blob:')){const data=await(await fetch(ref)).blob();const bytes=new Uint8Array(await data.slice(0,8).arrayBuffer());const mime=bytes[0]===0x89&&bytes[1]===0x50?'image/png':bytes[0]===0xff&&bytes[1]===0xd8?'image/jpeg':bytes[0]===0x47&&bytes[1]===0x49?'image/gif':data.type;blob=mime.startsWith('image/')?new Blob([data],{type:mime}):undefined;}else blob=await resolveImage(ref,resourcePath,input,archive);}catch{/* report at the reference */}if(blob){const hash=await sink.asset(blob,ref);await sink.block('reflow',{kind:'image',source:locator(),groupId:group,layout:{flow:'inline'},status:'ready',alt:value('alt'),asset:{kind:'stored',hash}});}else{sink.warning(`Chưa có ảnh ${ref}`);await sink.block('reflow',{kind:'image',source:locator(),groupId:group,layout:{flow:'inline'},status:'unavailable',alt:value('alt'),asset:{kind:'missing',originalReference:ref,reason:'Chưa cung cấp tài nguyên ảnh'}});}return;}
      if(tag==='br'){buffer+='\n';return;}
      const groupBlock=blockTags.has(tag);const oldHeading=heading,oldRole=role;if(groupBlock){await newGroup();heading=/^h[1-6]$/.test(tag)?+tag[1]:undefined;role=tag==='li'?'list-item':tag==='blockquote'?'quote':tag==='pre'?'preformatted':tag==='figcaption'?'caption':tag==='td'||tag==='th'?'table-cell':'paragraph';}
      const nextStyle={...style,bold:style.bold||tag==='strong'||tag==='b',italic:style.italic||tag==='em'||tag==='i',underline:style.underline||tag==='u',href:tag==='a'?safeHref(value('href')??''):style.href};
      for(const child of node.childNodes)await walk(child,nextStyle);
      if(groupBlock){await newGroup();heading=oldHeading;role=oldRole;}
    }finally{depth--;}
  }
  for(const node of root.childNodes)await walk(node);await flush();
}
