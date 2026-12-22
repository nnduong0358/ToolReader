import {it,expect} from 'vitest';import {isChapterHeading} from '../../src/content/normalize/toc';
it('detects chapter headings and ignores prose',()=>{for(const label of ['Chương 1','Chapter 2: Start','第3章 你好'])expect(isChapterHeading(label)).toBe(true);for(const label of ['Hắn đang đọc Chương 1','A chapter about words','trước 第3章'])expect(isChapterHeading(label)).toBe(false);});
