export const TXT_TOC_VERSION = 1;
const chapterHeading = /^(?:(?:(?:chương|chapter)\s+(?:\d+|[ivxlcdm]+)|thứ\s+(?:\d+|[ivxlcdm]+)\s+chương)(?=$|[\s.:：–—-])|第[\d〇零一二三四五六七八九十百千万兩两]+[章节卷回](?=$|[\s.:：–—-]|[^第]))/iu;

export function isChapterHeading(text:string){
 const value=text.trim();
 return value.length<=240&&chapterHeading.test(value.normalize('NFC'));
}
