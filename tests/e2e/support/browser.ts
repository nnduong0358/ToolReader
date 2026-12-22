import { expect, type Page } from '@playwright/test';
export async function openToolReader(page: Page) { await page.goto('/'); await expect(page.locator('body')).toContainText('ToolReader'); }
