import {test,expect} from '@playwright/test';
import path from 'node:path';
test('DOC legacy converts locally on the isolated converter page',async({page})=>{test.setTimeout(160000);await page.goto('/converter/');expect(await page.evaluate(()=>crossOriginIsolated)).toBe(true);await page.locator('input[type=file]').setInputFiles(path.resolve('tests/fixtures/generated/converted-97/word1.doc'));await expect(page.getByRole('status')).toHaveText(/Đã chuyển đổi|Error:/,{timeout:125000});await expect(page.getByRole('status')).toContainText('Đã chuyển đổi',{timeout:1000});});
