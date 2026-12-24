import {openReaderControls} from './support/reader';
import {test,expect} from '@playwright/test';
for(const width of [360,390,768,1024])test(`responsive offline reader ${width}px`,async({page,context})=>{
 await page.setViewportSize({width,height:width<500?780:900});await page.goto('/');await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload();await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);await context.setOffline(true);
 await page.getByLabel('Chọn tệp truyện').setInputFiles({name:'mobile.txt',mimeType:'text/plain',buffer:Buffer.from('Chương 1\n'+ 'Tiếng Việt đọc truyện trên thiết bị nhỏ.\n'.repeat(100)+'Chương 2\nKết thúc.')});
 await expect(page.locator('.reading-text')).toContainText('Tiếng Việt',{timeout:15000});
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await openReaderControls(page);await page.getByRole('button',{name:/Tối/}).click();await page.getByRole('button',{name:'Đóng bảng'}).click();
 await page.getByRole('button',{name:'Mục lục'}).click();await expect(page.getByRole('button',{name:'Chương 2',exact:true})).toBeVisible();await page.getByRole('button',{name:'Chương 2',exact:true}).click();await expect(page.getByText('Kết thúc.',{exact:true})).toBeInViewport();
 await page.setViewportSize({width:width<500?780:1024,height:width<500?width:768});await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.reload();await expect(page.locator('.reading-text')).toContainText('Kết thúc.');
});

test('fits a wide embedded image on a narrow reader and restores the reading view after zoom',async({page,context})=>{
 await page.setViewportSize({width:360,height:780});const {readFile}=await import('node:fs/promises');const picture=(await readFile('tests/fixtures/generated/wide.png')).toString('base64');await page.goto('/');await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload();await context.setOffline(true);
 await page.getByLabel('Chọn tệp truyện').setInputFiles({name:'wide.html',mimeType:'text/html',buffer:Buffer.from(`<h1>Chương 1</h1><p>Trước ảnh <img src="data:image/png;base64,${picture}"/> sau ảnh.</p>`)});const image=page.locator('.reading-text img');await expect(image).toBeVisible();await expect.poll(()=>image.evaluate(el=>el.getBoundingClientRect().width)).toBeLessThanOrEqual(324);await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await image.locator('..').click();await expect(page.getByRole('dialog',{name:'Ảnh phóng to'})).toBeVisible();await page.getByRole('button',{name:'+',exact:true}).click();await page.getByRole('button',{name:'Đóng ×'}).click();await expect(page.locator('.reading-text')).toContainText('sau ảnh.');await expect(image).toBeVisible();
});
