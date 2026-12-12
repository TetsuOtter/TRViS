import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('trvis-privacy-accepted', 'yes'));
});

test('GitHub Pages build loads the timetable and static assets', async ({ page }) => {
  const response = await page.goto('/TRViS/');
  expect(response?.status()).toBe(200);
  await expect(page.locator('.trvis-timetable tbody tr')).toHaveCount(18);
  expect(await page.locator('.app-icon-button img').evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
});

test('GitHub Pages hash routes keep settings and start screens inside the repository path', async ({ page }) => {
  await page.goto('/TRViS/');
  await page.getByRole('button', { name: 'メニュー' }).click();
  await page.getByRole('link', { name: '設定' }).click();
  await expect(page).toHaveURL(/\/TRViS\/#\/settings$/);
  await expect(page.locator('.settings-page')).toBeVisible();
  await page.getByRole('link', { name: 'メニュー' }).click();
  await expect(page).toHaveURL(/\/TRViS\/#\/start$/);
  await expect(page.locator('.start-home-hero')).toBeVisible();
  await page.getByRole('button', { name: 'デモデータで開始' }).click();
  await page.locator('.start-home-group-list button').first().click();
  await page.getByRole('button', { name: '開く', exact: true }).click();
  await expect(page).toHaveURL(/\/TRViS\/#\/$/);
  await expect(page.locator('.trvis-timetable tbody tr')).toHaveCount(18);
});

test('installed PWA opens the timetable without network access', async ({ page }) => {
  await page.goto('/TRViS/');
  const manifest = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(manifest).toBe('/TRViS/manifest.webmanifest');
  const manifestResponse = await page.request.get(manifest!);
  expect(manifestResponse.ok()).toBe(true);
  const data = await manifestResponse.json();
  expect(data.display).toBe('standalone');
  expect(data.icons.map((icon: { sizes: string }) => icon.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.route('**/*', route => route.abort());
  await page.reload();
  await expect(page.locator('.trvis-timetable tbody tr')).toHaveCount(18);
});
