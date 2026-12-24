import {it,expect} from 'vitest';import {isChapterHeading} from '../../src/content/normalize/toc';
it('detects chapter headings and ignores prose',()=>{for(const label of ['Chương 1','Chapter 2: Start','第3章 你好'])expect(isChapterHeading(label)).toBe(true);for(const label of ['Hắn đang đọc Chương 1','A chapter about words','trước 第3章'])expect(isChapterHeading(label)).toBe(false);});
it('recognizes 30 Vietnamese, English and Han chapter titles without matching intervening prose',()=>{for(let i=1;i<=10;i++){for(const value of [`Chương ${i}: Khởi đầu`,`Chapter ${i} The journey`,`第${i}章 开始`])expect(isChapterHeading(value)).toBe(true);for(const value of [`Nhân vật đang đọc Chương ${i} trong thư viện.`,`A page in Chapter ${i}.`,`故事中的第${i}章。`])expect(isChapterHeading(value)).toBe(false);}});

it('recognizes Vietnamese ordinal prefixes with zero padding and composed or decomposed accents',()=>{
 for(const label of ['Thứ 01 chương: Rời núi','Thứ 99 chương: Gặp lại'.normalize('NFD'),'Chương 100:: Biến hóa']){
  expect(isChapterHeading(label)).toBe(true);
 }
 for(const line of ['Bây giờ đến thứ 01 chương','Thứ 01 chươngtrình']){
  expect(isChapterHeading(line)).toBe(false);
 }
});
