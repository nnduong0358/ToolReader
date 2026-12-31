import {openReaderControls} from './support/reader';
import {test,expect} from '@playwright/test';

test('floating menu clears the scrollbar and pages hold up to 50,000 words',async({page})=>{
 await page.goto('/');
 await page.addStyleTag({content:'.reader-scroll::-webkit-scrollbar { width: 20px }'});
 await page.getByLabel('Chọn tệp truyện').setInputFiles({
  name:'long.txt',mimeType:'text/plain',
  buffer:Buffer.from(('truyện '.repeat(100)+'\n').repeat(500)+'Cuối'),
 });
 const reader=page.locator('.reader-scroll');
 await expect(reader).toContainText('truyện');
 await expect(page.locator('.reader-import-progress')).toHaveCount(0);
 async function checkMenu(){
  await expect.poll(()=>reader.evaluate(el=>{
   const button=document.querySelector('.reader-menu-toggle')!;
   return el.scrollHeight>el.clientHeight &&
    button.getBoundingClientRect().right+4<=el.getBoundingClientRect().left+el.clientWidth;
  })).toBe(true);
 }
 await checkMenu();
 await openReaderControls(page);
 const limit=page.getByLabel('Số từ mỗi trang');
 await expect(limit).toHaveAttribute('max','50000');
 await limit.fill('50000');
 await limit.press('Tab');
 await page.getByRole('button',{name:'Phân trang',exact:true}).click();
 await expect(page.getByLabel('Số trang')).toHaveAttribute('max','2');
 await expect.poll(()=>reader.evaluate(el=>el.textContent!.split('truyện').length-1)).toBe(50000);
 await page.reload();
 await expect(reader).toContainText('truyện');
 await checkMenu();
 await openReaderControls(page);
 await expect(limit).toHaveValue('50000');
 await page.getByRole('button',{name:'Sau →'}).click();
 await expect(reader).toHaveText('Cuối');
});

test('reader applies Vietnamese typography, themes and custom colors to the actual page',async({page})=>{
 await page.goto('/');
 const sample='ấ ầ ẩ ẫ ậ ế ề ể ễ ệ';
 await page.getByLabel('Chọn tệp truyện').setInputFiles({
  name:'vietnamese.txt',mimeType:'text/plain',buffer:Buffer.from(sample.normalize('NFD')+'\nRất nhiều tiếng Việt.'),
 });
 const paragraph=page.locator('.reading-text p').first();
 const paper=page.locator('.reader-scroll');
 await expect(paragraph).toHaveText(sample);
 await expect(paragraph).toHaveCSS('font-family',/Georgia/);
 // A detached tone mark adds horizontal space to only some forms of â and ê.
 const widths=await paragraph.evaluate(async element=>{
  await document.fonts.ready;
  const range=document.createRange();
  const text=element.firstChild!;
  return text.textContent!.split(' ').map((_,i)=>{
   range.setStart(text,i*2);
   range.setEnd(text,i*2+1);
   return range.getBoundingClientRect().width;
  });
 });
 for(const group of [widths.slice(0,5),widths.slice(5)]){
  expect(Math.max(...group)-Math.min(...group)).toBeLessThan(1);
 }

 await openReaderControls(page);
 await page.getByRole('button',{name:'Sepia'}).click();
 await expect(paper).toHaveCSS('background-color','rgb(243, 231, 204)');
 await expect(paragraph).toHaveCSS('color','rgb(88, 68, 46)');
 await expect(page.getByLabel('Màu chữ')).toHaveValue('#58442e');
 await page.getByLabel('Phông chữ').selectOption({label:'Arial'});
 await expect(paragraph).toHaveCSS('font-family',/Arial/);
 await page.getByLabel('Cỡ chữ').fill('26');
 await expect(paragraph).toHaveCSS('font-size','26px');
 await expect(page.getByRole('button',{name:'Truyện này'})).toHaveCount(0);
 await page.getByLabel('Phông chữ').selectOption({label:'Sans-serif (không chân)'});
 await expect(paragraph).toHaveCSS('font-family','sans-serif');
 await page.getByRole('button',{name:/Tối/}).click();
 await expect(paper).toHaveCSS('background-color','rgb(28, 37, 34)');
 await expect(paragraph).toHaveCSS('color','rgb(223, 230, 223)');
 await page.getByLabel('Màu nền').fill('#203040');
 await expect(paper).toHaveCSS('background-color','rgb(32, 48, 64)');
 await page.getByLabel('Màu chữ').fill('#abcdef');
 await expect(paragraph).toHaveCSS('color','rgb(171, 205, 239)');
 await page.getByRole('button',{name:'Phân trang',exact:true}).click();
 await expect(page.getByLabel('Số trang')).toBeVisible();
 await page.setViewportSize({width:390,height:780});
 await page.reload();
 await expect(paper).toHaveCSS('background-color','rgb(32, 48, 64)');
 await expect(paragraph).toHaveCSS('color','rgb(171, 205, 239)');
 await expect(paragraph).toHaveCSS('font-family','sans-serif');
 await expect(paragraph).toHaveCSS('font-size','26px');
 await openReaderControls(page);
 await expect(page.getByLabel('Phông chữ')).toHaveValue('sans-serif');
 await page.getByRole('button',{name:'Khôi phục mặc định'}).click();
 await expect(paragraph).toHaveCSS('font-family',/Georgia/);
 await expect(paper).toHaveCSS('background-color','rgb(255, 253, 250)');
});

test('reader starts with hidden controls and recognizes both Vietnamese chapter orders',async({page})=>{
 await page.goto('/');
 await page.getByLabel('Chọn tệp truyện').setInputFiles({
  name:'reader.txt',mimeType:'text/plain',
  buffer:Buffer.from('Thứ 01 chương: Rời núi\n'+'Diệp Phàm đọc truyện. '.repeat(30)+'\nThứ 99 chương: Gặp lại\nChương 100:: Biến hóa\nKết thúc.'),
 });
 await expect(page.getByRole('heading',{name:'Thứ 01 chương: Rời núi'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Về thư viện'})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Mục lục'})).toHaveCount(0);
 await openReaderControls(page);
 await expect(page.getByRole('dialog',{name:'Cài đặt'})).toBeVisible();
 await page.getByRole('button',{name:'Mục lục'}).click();
 const toc=page.getByRole('dialog',{name:'Mục lục'});
 await expect(toc.locator('.toc-item')).toHaveText(['Thứ 01 chương: Rời núi','Thứ 99 chương: Gặp lại','Chương 100:: Biến hóa']);
 await toc.getByRole('button',{name:'Thứ 99 chương: Gặp lại'}).click();
 await expect(page.getByRole('heading',{name:'Thứ 99 chương: Gặp lại'})).toBeInViewport();
 await page.getByRole('button',{name:'Aa Cài đặt'}).click();
 await page.getByRole('button',{name:'Sepia'}).click();
 await page.getByRole('button',{name:'Phân trang',exact:true}).click();
 await page.getByLabel('Số từ mỗi trang').fill('40');
 await page.getByLabel('Số từ mỗi trang').press('Tab');
 await expect(page.getByLabel('Số từ mỗi trang')).toHaveValue('40');
 await expect(page.getByLabel('Số trang')).toBeVisible();
 await page.getByRole('button',{name:'Ẩn điều khiển đọc'}).click();
 await expect(page.getByRole('dialog',{name:'Cài đặt'})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Về thư viện'})).toHaveCount(0);
 await expect(page.getByLabel('Số trang')).toHaveCount(0);
 await page.reload();
 await expect(page.getByLabel('Số trang')).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Mở điều khiển đọc'})).toHaveAttribute('aria-expanded','false');
 await page.keyboard.press('ArrowRight');
 await expect(page.locator('.chapter-bubble')).toHaveText('2/3');
 await page.keyboard.press('ArrowRight');
 await expect(page.locator('.chapter-bubble')).toHaveText('3/3');
 await page.keyboard.press('ArrowLeft');
 await expect(page.locator('.chapter-bubble')).toHaveText('2/3');
 await expect(page.locator('.chapter-bubble')).toHaveCount(0,{timeout:6500});
});

test('reopens at a late chapter in a batched novel',async({page,context})=>{
 await page.goto('/');await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload();await context.setOffline(true);
 const text=Array.from({length:40},(_,i)=>`Chương ${i+1}\n${'Diệp Phàm đọc truyện tiếng Việt và chữ Hán 你好。\n'.repeat(700)}`).join('\n');
 await page.getByLabel('Chọn tệp truyện').setInputFiles({name:'batched.txt',mimeType:'text/plain',buffer:Buffer.from(text)});await expect(page.locator('.reading-text')).toContainText('Diệp Phàm',{timeout:30000});await expect(page.locator('.reader-import-progress')).toHaveCount(0,{timeout:30000});
 await openReaderControls(page);await page.getByRole('button',{name:'Mục lục'}).click();await page.getByRole('button',{name:'Chương 38',exact:true}).click();await expect(page.getByRole('heading',{name:'Chương 38',exact:true})).toBeInViewport({timeout:10000});
 await expect.poll(()=>page.evaluate(()=>new Promise<string>((resolve,reject)=>{const request=indexedDB.open('ToolReader');request.onerror=()=>reject(request.error);request.onsuccess=()=>{const db=request.result;const query=db.transaction('reading').objectStore('reading').getAll();query.onsuccess=()=>{resolve(query.result[0]?.anchor?.quoteAfter??'');db.close();};query.onerror=()=>{reject(query.error);db.close();};};}))).toBe('Chương 38');
 await page.reload();await expect(page.getByRole('heading',{name:'Chương 38',exact:true})).toBeInViewport({timeout:10000});
});

test('search worker counts all results and navigates to a later result window',async({page})=>{
 await page.goto('/');const text=Array.from({length:120},(_,i)=>`Đoạn ${i+1}. Diệp Phàm.`).join('\n');await page.getByLabel('Chọn tệp truyện').setInputFiles({name:'search.txt',mimeType:'text/plain',buffer:Buffer.from(text)});await expect(page.getByText('Đoạn 1. Diệp Phàm.',{exact:true})).toBeVisible();await expect(page.locator('.reader-import-progress')).toHaveCount(0);await openReaderControls(page);await page.getByRole('button',{name:'Tìm kiếm',exact:true}).click();await page.getByLabel('Tìm nội dung').fill('Diệp Phàm');await expect(page.getByText('120 kết quả',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Kết quả trước'}).click();await expect(page.getByText('120 kết quả · 120/120',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:/Đoạn 120/})).toBeVisible();
});

test('paged mode scrolls to the saved anchor on open and resets to top on chapter change',async({page})=>{
 await page.goto('/');
 const body=Array.from({length:30},(_,i)=>`Đoạn ${i+1}: Nội dung đọc truyện dài để tạo thanh cuộn trong chế độ phân trang.`).join('\n');
 const text=`Chương 1\n${body}\nChương 2\n${body}\nChương 3\n${body}`;
 await page.getByLabel('Chọn tệp truyện').setInputFiles({name:'paged-scroll.txt',mimeType:'text/plain',buffer:Buffer.from(text)});
 await expect(page.getByRole('heading',{name:'Chương 1',exact:true})).toBeVisible();
 await expect(page.locator('.reader-import-progress')).toHaveCount(0);
 await openReaderControls(page);
 await page.getByRole('button',{name:'Phân trang',exact:true}).click();
 await page.getByLabel('Số từ mỗi trang').fill('5000');
 await page.getByLabel('Số từ mỗi trang').press('Tab');
 await page.getByRole('button',{name:'Ẩn điều khiển đọc'}).click();
 await page.getByRole('heading',{name:'Chương 2',exact:true}).scrollIntoViewIfNeeded();
 await page.waitForTimeout(300);
 await page.reload();
 await expect(page.getByRole('heading',{name:'Chương 2',exact:true})).toBeInViewport();
 await page.keyboard.press('ArrowRight');
 await expect(page.locator('.chapter-bubble')).toHaveText('2/3');
 await expect.poll(()=>page.locator('.reader-scroll').evaluate(el=>el.scrollTop)).toBe(0);
});
