import { test } from '@playwright/test';
import { openToolReader } from './support/browser';
test('opens app shell', async ({page}) => { await openToolReader(page); });
