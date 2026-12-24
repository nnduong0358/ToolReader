// Minimal parse5-backed DOM operations used by the vendored MOBI parser.
import {parse,parseFragment,serialize,serializeOuter,defaultTreeAdapter} from 'parse5';
const HTML='http://www.w3.org/1999/xhtml';
const isElement=node=>typeof node?.tagName==='string';
const attribute=(node,name)=>node.attrs?.find(attr=>attr.name===name)?.value??null;
function walk(root,visit){
 const pending=[root];
 while(pending.length){const node=pending.pop();visit(node);const children=node.childNodes??[];for(let i=children.length-1;i>=0;i--)pending.push(children[i]);}
}
function selectorMatches(node,selector){
 const expression=/^([\w:-]+)?(?:\[([\w:-]+)(?:="([\s\S]*)")?\])?$/.exec(selector);
 if(!expression||!isElement(node))return false;
 const [,tag,key,value]=expression;
 if(tag&&node.tagName.toLowerCase()!==tag.toLowerCase())return false;
 if(key){const actual=attribute(node,key);if(actual===null)return false;if(value!==undefined){const decoded=value.replace(/\\([0-9a-f]{1,6})\s?/gi,(_,hex)=>String.fromCodePoint(parseInt(hex,16)));if(actual!==decoded)return false;}}
 return true;
}
class Element {
 constructor(node){this.node=node;}
 get tagName(){return this.node.tagName;}
 get namespaceURI(){return this.node.namespaceURI;}
 get parentElement(){return isElement(this.node.parentNode)?new Element(this.node.parentNode):null;}
 get innerText(){const chunks=[];walk(this.node,node=>{if(node.nodeName==='#text')chunks.push(node.value);});return chunks.join('');}
 getAttribute(name){return attribute(this.node,name);}
 setAttribute(name,value){const old=this.node.attrs.find(attr=>attr.name===name);if(old)old.value=String(value);else this.node.attrs.push({name,value:String(value)});}
 set src(value){this.setAttribute('src',value);}
 set href(value){this.setAttribute('href',value);}
 set poster(value){this.setAttribute('poster',value);}
 append(child){defaultTreeAdapter.appendChild(this.node,child.node);}
 replaceWith(element){const parent=this.node.parentNode;if(!parent)return;const cloned=parseFragment(serializeOuter(element.node)).childNodes[0];if(!cloned)return;defaultTreeAdapter.insertBefore(parent,cloned,this.node);defaultTreeAdapter.detachNode(this.node);}
}
class Document {
 constructor(root){this.root=root;}
 querySelectorAll(selector){const parts=selector.split(/\s*>\s*/);const match=[];walk(this.root,node=>{if(selectorMatches(node,parts.at(-1))&&(parts.length===1||selectorMatches(node.parentNode,parts[0])))match.push(new Element(node));});return match;}
 querySelector(selector){return this.querySelectorAll(selector)[0]??null;}
 getElementById(id){let found=null;walk(this.root,node=>{if(!found&&isElement(node)&&attribute(node,'id')===id)found=new Element(node);});return found;}
 getElementsByTagName(name){return this.querySelectorAll(name);}
 getElementsByTagNameNS(namespace,name){return this.getElementsByTagName(name).filter(node=>node.namespaceURI===namespace);}
 get documentElement(){const node=this.root.childNodes?.find(isElement);return node?new Element(node):null;}
 get head(){return this.querySelector('head');}
 createElement(tag){return new Element(defaultTreeAdapter.createElement(tag,HTML,[]));}
 createTextNode(text){return {node:defaultTreeAdapter.createTextNode(text)};}
}
export class DOMParser {
 parseFromString(markup,type){
  const root=type==='application/xml'||type==='image/svg+xml'?parseFragment(markup):parse(markup);
  const pending=[[root,0]];let count=0;
  while(pending.length){const [node,depth]=pending.pop();if(++count>200000||depth>300)throw Error('Cấu trúc sách quá phức tạp.');for(const child of node.childNodes??[])pending.push([child,depth+1]);}
  return new Document(root);
 }
}
export class XMLSerializer {serializeToString(document){return serialize(document.root);}}
