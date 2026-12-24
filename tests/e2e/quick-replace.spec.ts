import {test,expect} from '@playwright/test';
import {openReaderControls,selectReaderText} from './support/reader';

test('quick replace appears for selected text and saves case-insensitive rules',async({page})=>{
 await page.goto('/');
 await page.getByLabel('Chọn tệp truyện').setInputFiles({
  name:'names.txt',mimeType:'text/plain',
  buffer:Buffer.from('Chương 1\nDiệp Phàm đọc truyện.\ndiệp phàm trở về.'),
 });
 const trigger=page.getByRole('button',{name:'Đổi từ nhanh'});
 await expect(page.getByText('Diệp Phàm đọc truyện.',{exact:true})).toBeVisible();
 await expect(trigger).toHaveCount(0);
 await selectReaderText(page,'Diệp Phàm');
 await expect(trigger).toBeVisible();
 await trigger.click();
 const popup=page.getByRole('dialog',{name:'Đổi từ nhanh'});
 await expect(popup.getByLabel('Từ gốc')).toHaveValue('Diệp Phàm');
 await expect(popup.getByLabel('Phân biệt hoa thường')).not.toBeChecked();
 await expect(popup.getByLabel('Chỉ khớp nguyên từ')).toBeChecked();
 const hint=popup.getByText(/Ví dụ.*Annie/);
 await expect(hint).toBeHidden();
 await popup.getByRole('button',{name:'Giải thích khớp nguyên từ'}).hover();
 await expect(hint).toBeVisible();
 await popup.getByLabel('Thay bằng').fill('Ye Fan');
 await popup.getByRole('button',{name:'Lưu quy tắc'}).click();
 await expect(page.getByText('Ye Fan đọc truyện.',{exact:true})).toBeVisible();
 await expect(page.getByText('Ye Fan trở về.',{exact:true})).toBeVisible();
 await expect(trigger).toHaveCount(0);
 await openReaderControls(page);
 await page.getByRole('button',{name:'Xem bản gốc'}).click();
 await expect(page.getByText('Diệp Phàm đọc truyện.',{exact:true})).toBeVisible();
 await page.reload();
 await expect(page.getByText('Ye Fan đọc truyện.',{exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Về thư viện'})).toHaveCount(0);
});

test('on a narrow screen replaced text opens its source phrase for editing',async({page})=>{
 await page.setViewportSize({width:360,height:640});
 await page.goto('/');
 await page.getByLabel('Chọn tệp truyện').setInputFiles({
  name:'select.txt',mimeType:'text/plain',buffer:Buffer.from('Diệp Phàm đọc truyện.'),
 });
 await expect(page.getByText('Diệp Phàm đọc truyện.',{exact:true})).toBeVisible();
 await selectReaderText(page,'Diệp Phàm');
 await page.getByRole('button',{name:'Đổi từ nhanh'}).click();
 await page.getByLabel('Thay bằng').fill('Ye Fan');
 await page.getByRole('button',{name:'Lưu quy tắc'}).click();
 await expect(page.getByText('Ye Fan đọc truyện.',{exact:true})).toBeVisible();
 await selectReaderText(page,'Ye Fan');
 await page.getByRole('button',{name:'Đổi từ nhanh'}).click();
 const popup=page.getByRole('dialog',{name:'Đổi từ nhanh'});
 await expect(popup.getByLabel('Từ gốc')).toHaveValue('Diệp Phàm');
 await expect(popup.getByLabel('Thay bằng')).toHaveValue('Ye Fan');
 await expect(popup).toBeInViewport({ratio:1});
 const help=popup.getByRole('button',{name:'Giải thích khớp nguyên từ'});
 await help.click();
 await expect(help).toHaveAttribute('aria-expanded','true');
 await expect(popup.getByText(/Ví dụ.*Annie/)).toBeVisible();
 await popup.getByLabel('Thay bằng').fill('Diệp Fan');
 await popup.getByRole('button',{name:'Lưu quy tắc'}).click();
 await expect(page.getByText('Diệp Fan đọc truyện.',{exact:true})).toBeVisible();
});
