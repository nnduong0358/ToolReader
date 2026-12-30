import {openReaderControls} from './support/reader';
import {test,expect} from '@playwright/test';
test('manage groups, names and library filters',async({page})=>{await page.goto('/');await page.getByLabel('Chọn tệp truyện').setInputFiles({name:'library.txt',mimeType:'text/plain',buffer:Buffer.from('Chương 1\nTruyện của tôi')});await expect(page.getByText('Truyện của tôi',{exact:true})).toBeVisible();await openReaderControls(page);await page.getByRole('button',{name:'Về thư viện'}).click();await page.getByRole('button',{name:'Nhóm truyện',exact:true}).click();await page.getByLabel('Tên nhóm').fill('Huyền huyễn');await page.getByRole('button',{name:'Tạo nhóm'}).click();await expect(page.getByRole('dialog',{name:'Nhóm truyện'}).getByText('Huyền huyễn',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Đóng',exact:true}).click();await page.getByRole('button',{name:'Quản lý library'}).click();await page.getByLabel('Tên hiển thị').fill('Truyện mới');await page.getByRole('button',{name:'Lưu tên'}).click();await expect(page.getByRole('heading',{name:'Truyện mới'})).toBeVisible();});

test('story shelves keep marked books out of the main list and protect archived copies',async({page})=>{
 await page.goto('/');
 await page.getByLabel('Chọn tệp truyện').setInputFiles({
  name:'truyen.txt',mimeType:'text/plain',buffer:Buffer.from('Chương 1\nMột truyện để đọc.'),
 });
 await expect(page.getByText('Một truyện để đọc.',{exact:true})).toBeVisible();
 await openReaderControls(page);
 await page.getByRole('button',{name:'Về thư viện'}).click();
 const book=page.locator('.book-card');
 const manage=page.getByRole('button',{name:'Quản lý truyen'});
 const dialog=page.getByRole('dialog',{name:'Quản lý truyện'});
 await expect(page.locator('.recent-item')).toHaveCount(1);
 await book.getByRole('button',{name:'Đánh dấu đã đọc'}).click();
 await expect(page.locator('.book-card,.recent-item')).toHaveCount(0);
 await page.getByRole('button',{name:'Đã đọc (1)'}).click();
 await expect(book.locator('.document-shelf-read')).toHaveText('Đã đọc');

 await manage.click();
 await dialog.getByRole('button',{name:'Bỏ truyện'}).click();
 await expect(book).toHaveCount(0);
 await page.getByRole('button',{name:'Bỏ truyện (1)'}).click();
 await expect(book.locator('.document-shelf-dropped')).toHaveText('Bỏ truyện');

 await manage.click();
 await dialog.getByRole('button',{name:'Lưu trữ truyện'}).click();
 await page.reload();
 await expect(page.getByRole('button',{name:'Danh sách chính (0)'})).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('.book-card,.recent-item')).toHaveCount(0);
 await page.getByRole('button',{name:'Truyện lưu trữ (1)'}).click();
 await expect(book.locator('.document-shelf-archived')).toHaveText('Lưu trữ');
 await manage.click();
 await expect(dialog.getByRole('button',{name:'Xóa khỏi thư viện'})).toHaveCount(0);
 await dialog.getByRole('button',{name:'Đưa về danh sách chính'}).click();
 await page.getByRole('button',{name:'Danh sách chính (1)'}).click();
 await manage.click();
 await expect(dialog.getByRole('button',{name:'Xóa khỏi thư viện'})).toBeVisible();
});
