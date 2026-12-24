import {test,expect} from '@playwright/test';
import path from 'node:path';
for(const [name,text] of [['Word6.doc','The quick brown fox jumps over the lazy dog'],['Word95.doc','Last (4th) paragraph.']])test(`reads genuine ${name} locally`,async({page,context})=>{
 test.setTimeout(150000);await page.goto('/');await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload();await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
 await page.getByRole('button',{name:'Chuẩn bị DOC offline'}).click();await expect(page.getByText('Word cũ đã sẵn sàng offline')).toBeVisible({timeout:60000});await context.setOffline(true);
 await page.getByLabel('Chọn tệp truyện').setInputFiles(path.resolve('tests/fixtures/legacy-word',name));await expect(page.locator('.reading-text').or(page.getByRole('alert')).first()).toBeVisible({timeout:60000});await expect(page.getByRole('alert')).toHaveCount(0);await expect(page.locator('.reading-text')).toContainText(text,{timeout:10000});
});
