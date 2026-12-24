import type {DocumentAdapter} from './adapter';
import {Archive,resolvePath} from './archive-reader';
import {xml,descendants,children,attr,textOf,type XmlNode} from './xml-reader';
import {parseMarkup,type AuthoredHeading} from './markup-walker';
import {parseFragment,type DefaultTreeAdapterMap} from 'parse5';
import {ContentError} from '../errors';

type Node=DefaultTreeAdapterMap['childNode'];
type Element=DefaultTreeAdapterMap['element'];
const element=(node:Node):node is Element=>'tagName'in node;
const attribute=(node:Element,name:string)=>node.attrs.find(a=>a.name===name||`${a.prefix}:${a.name}`===name)?.value;
function findElements(nodes:Node[],tag:string):Element[]{const result:Element[]=[];const stack=[...nodes].reverse();while(stack.length){const node=stack.pop()!;if(element(node)){if(node.tagName===tag)result.push(node);for(let i=node.childNodes.length-1;i>=0;i--)stack.push(node.childNodes[i]);}}return result;}
function nodeText(root:Node){const text:string[]=[];const stack=[root];while(stack.length){const node=stack.pop()!;if(node.nodeName==='#text'&&'value'in node)text.push(node.value);else if(element(node))for(let i=node.childNodes.length-1;i>=0;i--)stack.push(node.childNodes[i]);}return text.join('').trim();}
async function authoredToc(archive:Archive,opf:XmlNode,opfPath:string){
 const byPath=new Map<string,AuthoredHeading[]>();const items=descendants(opf,'item');
 function add(base:string,href:string|undefined,label:string,level:number){if(!href||!label||/^[a-z][a-z0-9+.-]*:/i.test(href))return;try{const path=resolvePath(base,href.split('#')[0]||base.split('/').at(-1)!);if(!archive.has(path))return;const fragment=decodeURIComponent(href.split('#')[1]??'');const list=byPath.get(path)??[];list.push({fragment,label,level:Math.min(6,Math.max(1,level))});byPath.set(path,list);}catch{/* Invalid navigation reference. */}}
 const nav=items.find(item=>attr(item,'properties')?.split(/\s+/).includes('nav'));
 if(nav){const href=attr(nav,'href');if(href){try{const path=resolvePath(opfPath,href),root=parseFragment(await archive.text(path));const choices=findElements(root.childNodes,'nav');const selected=choices.find(n=>attribute(n,'epub:type')?.split(/\s+/).includes('toc')||attribute(n,'role')==='doc-toc')??choices[0];if(selected){for(const link of findElements(selected.childNodes,'a')){let depth=0;let parent=link.parentNode;while(parent&&parent!==selected){if('tagName'in parent&&parent.tagName==='ol')depth++;parent='parentNode'in parent?parent.parentNode:null;}add(path,attribute(link,'href'),nodeText(link),depth);}}}catch{/* Fall back to headings/NCX. */}}}
 if(byPath.size===0){const ncx=items.find(item=>attr(item,'media-type')==='application/x-dtbncx+xml');const href=attr(ncx,'href');if(href){try{const path=resolvePath(opfPath,href),tree=xml(await archive.text(path));function visit(node:XmlNode,level:number){const label=descendants(children(node,'navLabel')[0]??node,'text')[0];const content=children(node,'content')[0];add(path,attr(content,'src'),label?textOf(label).trim():'',level);for(const child of children(node,'navPoint'))visit(child,level+1);}const map=descendants(tree,'navMap')[0];if(map)for(const point of children(map,'navPoint'))visit(point,1);}catch{/* Detected chapter headings remain available. */}}}
 return byPath;
}
export const epubAdapter:DocumentAdapter={async parse(input,sink){
 const archive=await new Archive(input.file).open();try{
  if(archive.has('META-INF/encryption.xml')){const encrypted=xml(await archive.text('META-INF/encryption.xml'));const methods=descendants(encrypted,'EncryptionMethod');if(!methods.length||methods.some(method=>!['http://www.idpf.org/2008/embedding','http://ns.adobe.com/pdf/enc#RC'].includes(attr(method,'Algorithm')??'')))throw new ContentError('DRM_OR_ENCRYPTED','EPUB có mã hóa không hỗ trợ.');}
  const container=xml(await archive.text('META-INF/container.xml'));const opfPath=attr(descendants(container,'rootfile')[0],'full-path');if(!opfPath)throw Error('EPUB thiếu package manifest.');
  const opf=xml(await archive.text(opfPath));const items=new Map(descendants(opf,'item').map(n=>[attr(n,'id'),attr(n,'href')]));const spine=descendants(opf,'itemref');if(!spine.length)throw Error('EPUB không có nội dung đọc.');
  const headings=await authoredToc(archive,opf,opfPath);sink.view('reflow','reflow',{text:true,reflow:true,search:true});let index=0;
  for(const ref of spine){const href=items.get(attr(ref,'idref'));if(href){const path=resolvePath(opfPath,href);await parseMarkup(await archive.text(path),path,input,sink,archive,false,headings.get(path));}sink.progress(++index/spine.length);}
 }finally{await archive.close();}
}};
