import {expect,it} from 'vitest';import {decodeBytes} from '../../src/content/codecs/native';import {legacyEncode} from '../../src/content/codecs/vietnamese-legacy';import {detectEncoding} from '../../src/content/codecs/detect';import {decodeLines} from '../../src/content/codecs/decode-stream';
const samples=['tiếng việt của người đọc truyện việt nam','một chương truyện của diệp phàm','người đọc truyện tiếng việt và chữ hán'];
for(const enc of ['tcvn3','vni','viqr'] as const)for(const text of samples)it(`${enc} roundtrip ${text}`,()=>expect(decodeBytes(legacyEncode(text,enc),enc)).toBe(text));
it('keeps Unicode text and line source ranges',async()=>{const bytes=new TextEncoder().encode('Chương 1\nTiếng Việt 😀\n你好');expect(detectEncoding(bytes)).toBe('utf-8');const lines=[];for await(const line of decodeLines(new Blob([bytes]),'utf-8'))lines.push(line);expect(lines.map(l=>l.text)).toEqual(['Chương 1','Tiếng Việt 😀','你好']);expect(lines[1].byteStart).toBe(new TextEncoder().encode('Chương 1\n').length);});

it('does not mistake long English ASCII prose for UTF-16 Han characters',()=>expect(detectEncoding(new TextEncoder().encode('Chapter 1\nAn ordinary English sentence. '.repeat(1000)))).toBe('utf-8'));
for(const enc of ['tcvn3','vni','viqr'] as const)for(const text of samples)it(`detects ${enc} for ${text}`,()=>expect(detectEncoding(legacyEncode(text,enc))).toBe(enc));

const nativeSamples=[
  [
    "windows-1258",
    "Tiếng Việt đọc truyện của Diệp Phàm.",
    "5469eaec6e67205669eaf27420f06ff2632074727579eaf26e206375d261204469eaf270205068e06d2e"
  ],
  [
    "windows-1258",
    "Một chương truyện của người Việt.",
    "4df4f274206368fdf56e672074727579eaf26e206375d261206e67fdf5cc69205669eaf2742e"
  ],
  [
    "windows-1258",
    "Người đọc truyện tiếng Việt và chữ Hán.",
    "4e67fdf5cc6920f06ff2632074727579eaf26e207469eaec6e67205669eaf2742076e0206368fdde2048e16e2e"
  ],
  [
    "gb18030",
    "简体中文小说的故事，第一章开始。",
    "bcf2cce5d6d0cec4d0a1cbb5b5c4b9cacac2a3acb5dad2bbd5c2bfaacabca1a3"
  ],
  [
    "gb18030",
    "你好，世界！这是一本中文小说。",
    "c4e3bac3a3accac0bde7a3a1d5e2cac7d2bbb1bed6d0cec4d0a1cbb5a1a3"
  ],
  [
    "gb18030",
    "小说里的故事在图书馆开始。",
    "d0a1cbb5c0efb5c4b9cacac2d4dacdbccae9b9ddbfaacabca1a3"
  ],
  [
    "big5",
    "繁體中文小說的故事，第一章開始。",
    "c163c5e9a4a4a4e5a470bba1aabaac47a8c6a141b2c4a440b3b9b67da96ca143"
  ],
  [
    "big5",
    "你好，世界！這是一本中文小說。",
    "a741a66ea141a540acc9a149b36fac4fa440a5bba4a4a4e5a470bba1a143"
  ],
  [
    "big5",
    "小說裡的故事在圖書館開始。",
    "a470bba1b8ccaabaac47a8c6a662b9cfaed1c05db67da96ca143"
  ],
  [
    "utf-16le",
    "Tiếng Việt đọc truyện của Diệp Phàm.",
    "54006900bf1e6e006700200056006900c71e740020001101cd1e630020007400720075007900c71e6e0020006300e71e6100200044006900c71e7000200050006800e0006d002e00"
  ],
  [
    "utf-16le",
    "Một chương truyện của người Việt.",
    "4d00d91e7400200063006800b001a1016e00670020007400720075007900c71e6e0020006300e71e610020006e006700b001dd1e6900200056006900c71e74002e00"
  ],
  [
    "utf-16le",
    "Người đọc truyện tiếng Việt và chữ Hán.",
    "4e006700b001dd1e690020001101cd1e630020007400720075007900c71e6e00200074006900bf1e6e006700200056006900c71e740020007600e000200063006800ef1e20004800e1006e002e00"
  ],
  [
    "utf-16be",
    "Tiếng Việt đọc truyện của Diệp Phàm.",
    "005400691ebf006e00670020005600691ec70074002001111ecd0063002000740072007500791ec7006e002000631ee700610020004400691ec7007000200050006800e0006d002e"
  ],
  [
    "utf-16be",
    "Một chương truyện của người Việt.",
    "004d1ed9007400200063006801b001a1006e0067002000740072007500791ec7006e002000631ee700610020006e006701b01edd00690020005600691ec70074002e"
  ],
  [
    "utf-16be",
    "Người đọc truyện tiếng Việt và chữ Hán.",
    "004e006701b01edd0069002001111ecd0063002000740072007500791ec7006e0020007400691ebf006e00670020005600691ec700740020007600e00020006300681eef0020004800e1006e002e"
  ]
] as const;
for(const [encoding,text,hex] of nativeSamples)it(`decodes ${encoding} sample ${text}`,()=>{const bytes=Uint8Array.from(Buffer.from(hex,'hex'));expect(decodeBytes(bytes,encoding)).toBe(text);});
for(const [encoding,text,hex] of nativeSamples)it(`recognizes ${encoding} sample ${text}`,()=>{const bytes=Uint8Array.from(Buffer.from(hex,'hex'));expect(decodeBytes(bytes,detectEncoding(bytes))).toBe(text);});
for(const text of samples)it(`recognizes UTF-8 with and without BOM: ${text}`,()=>{const bytes=new TextEncoder().encode(text);expect(detectEncoding(bytes)).toBe('utf-8');expect(detectEncoding(Uint8Array.from([0xef,0xbb,0xbf,...bytes]))).toBe('utf-8');});
it('auto-detects mixed Vietnamese and Han text in GB18030',async()=>{const {readFile}=await import('node:fs/promises');const bytes=new Uint8Array(await readFile('tests/fixtures/generated/gb18030.txt'));const expected=await readFile('tests/fixtures/generated/utf8.txt','utf8');expect(decodeBytes(bytes,detectEncoding(bytes))).toBe(expected);});
for(const encoding of ['gb18030','big5','utf-16le'] as const)it(`keeps multibyte characters across long-line boundaries: ${encoding}`,async()=>{
 const prefix=encoding==='utf-16le'?Buffer.from('a','utf16le'):Buffer.from('a');const phrase=encoding==='utf-16le'?Buffer.from('😀','utf16le'):encoding==='gb18030'?Buffer.from('c4e3','hex'):Buffer.from('a741','hex');const bytes=Buffer.concat([prefix,...Array.from({length:150000},()=>phrase)]);const parts=[];for await(const line of decodeLines(new Blob([bytes]),encoding))parts.push(line.text);expect(parts.join('')).toBe(decodeBytes(bytes,encoding));
});
