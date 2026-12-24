import {openReaderControls} from './support/reader';
import {test,expect} from '@playwright/test';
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
 await page.getByLabel('Số từ mỗi trang').fill('100');
 await page.getByLabel('Số từ mỗi trang').press('Tab');
 await expect(page.getByLabel('Số trang')).toBeVisible();
 await page.getByRole('button',{name:'Ẩn điều khiển đọc'}).click();
 await expect(page.getByRole('dialog',{name:'Cài đặt'})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Về thư viện'})).toHaveCount(0);
 await expect(page.getByLabel('Số trang')).toHaveCount(0);
 await page.reload();
 await expect(page.getByLabel('Số trang')).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Mở điều khiển đọc'})).toHaveAttribute('aria-expanded','false');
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
