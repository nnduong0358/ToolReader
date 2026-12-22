import type {AdapterSink,ParseInput} from '../adapter';import {Archive,mimeFor} from '../archive-reader';import {xml,children,descendants,local,attr,textOf,type XmlNode} from '../xml-reader';import {relations,type Relation} from './package';import type {SourceLocator} from '../../locators';import {legacyDecode} from '../../codecs/vietnamese-legacy';import {safeHref} from '../../model';
export async function walkWordPart(archive:Archive,part:string,input:ParseInput,sink:AdapterSink,styles:Map<string,number>){
 const tree=xml(await archive.text(part));const rel=await relations(archive,part);let ordinal=0;const assetCache=new Map<string,string>();
 function source(path:string):SourceLocator {const locator={kind:'xml' as const,part,path};return input.convertedFormat&&input.derivedHash?{kind:'converted',originalFormat:input.convertedFormat,derivedHash:input.derivedHash,locator}:locator;}
 async function emitImage(node:XmlNode,groupId:string,path:string){const embed=attr(node,'embed')??attr(node,'id')??attr(node,'link');const r=embed?rel.get(embed):undefined;if(!r||r.external||!archive.has(r.target)){sink.warning('Thiếu ảnh trong tài liệu Word.');await sink.block('reflow',{kind:'image',source:source(path),groupId,layout:{flow:'inline'},asset:{kind:'missing',originalReference:r?.target??embed??'ảnh',reason:'Tài nguyên chưa có'},status:'unavailable'});return;}
 let hash=assetCache.get(r.target);if(!hash){hash=await sink.asset(await archive.blob(r.target,mimeFor(r.target)),r.target);assetCache.set(r.target,hash);}await sink.block('reflow',{kind:'image',source:source(path),groupId,layout:{flow:'inline'},asset:{kind:'stored',hash},status:'ready',alt:'Ảnh minh họa'});}
 async function paragraph(p:XmlNode){const groupId=`${part}-p${ordinal++}`;const id=attr(descendants(p,'pStyle')[0],'val');const direct=attr(descendants(p,'outlineLvl')[0],'val');const level=direct!==undefined&&+direct<6?+direct+1:styles.get(id??'')??(/Heading(\d)/i.exec(id??'')?Number(/Heading(\d)/i.exec(id??'')![1]):undefined);let segment=0;let text='';let runs:{start:number;end:number;bold?:boolean;italic?:boolean;underline?:boolean;href?:string}[]=[];
 async function flush(){if(!text)return;await sink.block('reflow',{kind:'text',role:level?'heading':'paragraph',headingLevel:level,text,runs,source:source(`${groupId}/text${segment++}`),groupId,paragraphPart:'whole',layout:{flow:'inline'}});text='';runs=[];}
 async function visit(node:XmlNode,style:{bold?:boolean;italic?:boolean;underline?:boolean;href?:string;font?:string}={}){const name=local(node);if(['pPr','rPr','instrText','del','delText','commentRangeStart','commentRangeEnd'].includes(name))return;
 if(name==='AlternateContent'){const branch=children(node,'Choice')[0]??children(node,'Fallback')[0];if(branch)await visit(branch,style);return;}
 if(name==='blip'||name==='imagedata'){await flush();await emitImage(node,groupId,`${groupId}/image${segment++}`);return;}
 if(name==='p'&&node!==p){await flush();await paragraph(node);return;}
 if(name==='r'){const props=children(node,'rPr')[0];if(props){style={...style,bold:!!children(props,'b')[0],italic:!!children(props,'i')[0],underline:!!children(props,'u')[0],font:attr(children(props,'rFonts')[0],'ascii')??attr(children(props,'rFonts')[0],'hAnsi')};}}
 if(name==='hyperlink'){const target=rel.get(attr(node,'id')??'');if(target?.external)style={...style,href:safeHref(target.target)};}
 if(name==='t'||name==='tab'||name==='br'||name==='cr'){let content=name==='t'?textOf(node):name==='tab'?'\t':'\n';if(style.font?.startsWith('.Vn')||style.font?.startsWith('VNI-')){if([...content].every(c=>c.charCodeAt(0)<256))content=legacyDecode(Uint8Array.from([...content].map(c=>c.charCodeAt(0))),style.font.startsWith('.Vn')?'tcvn3':'vni');}const start=text.length;text+=content;if(style.bold||style.italic||style.underline||style.href)runs.push({start,end:text.length,bold:style.bold,italic:style.italic,underline:style.underline,href:style.href});return;}
 for(const child of children(node))await visit(child,style);
 }
 await visit(p);await flush();if(segment===0)await sink.block('reflow',{kind:'text',role:'paragraph',text:'',groupId,source:source(`${groupId}/empty`)});
 }
 async function walk(node:XmlNode){if(local(node)==='p'){await paragraph(node);return;}for(const child of children(node))await walk(child);}
 await walk(tree);
}
