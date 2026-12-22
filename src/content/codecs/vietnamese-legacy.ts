import tables from './legacy-tables.json';
export type LegacyEncoding='tcvn3'|'vni'|'viqr';
// Encoding-byte mappings derived from the factual VietUnicode code charts (https://vietunicode.sourceforge.net/charset/).
const maps:Record<LegacyEncoding,Record<string,string>>=tables;
export function isLegacy(value:string):value is LegacyEncoding{return value==='tcvn3'||value==='vni'||value==='viqr';}
export function legacyDecode(input:Uint8Array,encoding:LegacyEncoding):string {const map=maps[encoding];let raw='';for(let i=0;i<input.length;i+=4096)raw+=String.fromCharCode(...input.subarray(i,i+4096));let out='';const longest=encoding==='viqr'?4:2;for(let i=0;i<raw.length;){if(encoding==='viqr'&&raw[i]==='\\'&&i+1<raw.length){out+=raw[i+1];i+=2;continue;}let found=false;for(let n=Math.min(longest,raw.length-i);n>0;n--){const token=raw.slice(i,i+n);if(Object.hasOwn(map,token)){out+=map[token];i+=n;found=true;break;}}if(!found){out+=raw[i++];}}return out;}
export function legacyEncode(input:string,encoding:LegacyEncoding):Uint8Array{const inverse=new Map(Object.entries(maps[encoding]).map(([raw,unicode])=>[unicode,raw]));const data=[];for(const char of input.normalize('NFC')){const raw=inverse.get(char)??char;for(const c of raw)data.push(c.charCodeAt(0)&255);}return Uint8Array.from(data);}
