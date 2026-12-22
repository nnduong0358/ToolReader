import {isLegacy,legacyDecode} from './vietnamese-legacy';
export const ENCODINGS=[['utf-8','UTF-8'],['utf-16le','UTF-16 LE'],['utf-16be','UTF-16 BE'],['windows-1258','Windows-1258'],['tcvn3','TCVN3 (ABC)'],['vni','VNI Windows'],['viqr','VIQR'],['gb18030','GB18030 / GBK'],['big5','Big5']] as const;
export function decodeBytes(bytes:Uint8Array,encoding:string,strict=false){if(isLegacy(encoding))return legacyDecode(bytes,encoding).normalize('NFC');return new TextDecoder(encoding,{fatal:strict}).decode(bytes).normalize('NFC');}
