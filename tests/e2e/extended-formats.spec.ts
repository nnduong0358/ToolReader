import {test,expect} from '@playwright/test';
import path from 'node:path';
for(const [file,text] of [['book.fb2','Diệp Phàm.'],['converted-rtf/word1.rtf','Diệp Phàm 1'],['converted-rtf/word2.rtf','Diệp Phàm 2'],['converted-odt/word1.odt','Diệp Phàm 1'],['converted-odt/word2.odt','Diệp Phàm 2'],['book.mobi','Diệp Phàm trước ảnh'],['alice.azw3','Alice']])test(`reads ${file} offline`,async({page,context})=>{
 test.setTimeout(120000);await page.goto('/');await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload();await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
 if(file.endsWith('.rtf')){await page.getByRole('button',{name:'Chuẩn bị DOC offline'}).click();await expect(page.getByText('Word cũ đã sẵn sàng offline')).toBeVisible({timeout:60000});}
 await context.setOffline(true);await page.getByLabel('Chọn tệp truyện').setInputFiles(path.resolve('tests/fixtures/generated',file));await expect(page.locator('.reading-text')).toContainText(new RegExp(text,'i'),{timeout:30000});
 if(file.endsWith('.rtf')||file.endsWith('.odt')||file.endsWith('.mobi')||file.endsWith('.fb2')){const image=page.locator('.reading-text img').first();await expect(image).toBeVisible();await image.locator('..').click();await expect(page.getByRole('dialog',{name:'Ảnh phóng to'})).toBeVisible();await page.getByRole('button',{name:'Đóng ×'}).click();await expect(image).toBeVisible();}
 await expect(page.locator('.reader-import-progress')).toHaveCount(0);await page.reload();await expect(page.locator('.reading-text')).toContainText(new RegExp(text,'i'));
});
