import { expect, test, seedTimetable, loadJson } from '../tests/test-fixtures';
import fs from 'node:fs';

test.beforeEach(async ({ page }) => {
  await seedTimetable(page);
  await page.addInitScript(() => { localStorage.setItem('trvis-privacy-accepted', 'yes'); localStorage.setItem('trvis-privacy-version', '2026-12-crashlytics-v1'); });
});

test('Crashlytics source maps stay outside deployed assets and the offline cache', async () => {
  const files = fs.readdirSync('apps/web/dist', { recursive: true }).map(String);
  expect(files).not.toContain('analytics.html');
  expect(files).not.toContain('crashlytics.html');
  expect(files.filter(file => /\.m?js\.map$/.test(file))).toEqual([]);
  const privateFiles = fs.readdirSync('apps/web/.crashlytics-sourcemaps', { recursive: true }).map(String);
  expect(privateFiles.some(file => file.endsWith('.js.map'))).toBe(true);
  const version = JSON.parse(fs.readFileSync('apps/web/dist/build-version.json', 'utf8'));
  expect(version.appVersion).toBeTruthy();
  expect(JSON.parse(fs.readFileSync('apps/web/.crashlytics-sourcemaps/build-version.json', 'utf8'))).toEqual(version);
  expect(fs.readFileSync('apps/web/dist/sw.js', 'utf8')).not.toContain('.js.map');
});

test('GitHub Pages build loads the timetable and static assets', async ({ page }) => {
  const response = await page.goto('/TRViS/');
  expect(response?.status()).toBe(200);
  await expect(page.locator('.trvis-timetable tbody tr[data-row-id]')).toHaveCount(18);
  expect(await page.locator('.app-icon-button img').evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
});

test('GitHub Pages hash routes keep settings and start screens inside the repository path', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.clear()); // no timetable chosen yet
  await page.goto('/TRViS/');
  // The bare repository URL is Home, never an empty viewer.
  await expect(page.locator('.start-home-main-actions')).toBeVisible();
  await page.getByRole('link', { name: '設定' }).click();
  await expect(page).toHaveURL(/\/TRViS\/#\/settings$/);
  await expect(page.locator('.settings-page')).toBeVisible();
  await page.getByRole('link', { name: '戻る' }).click();
  await expect(page).toHaveURL(/\/TRViS\/#\/start$/);
  await expect(page.locator('.start-home-hero')).toBeVisible();
  await page.locator('.start-home-demo').click();
  await page.locator('.start-home-group-list button').first().click();
  await page.getByRole('button', { name: '開く', exact: true }).click();
  await expect(page).toHaveURL(/\/TRViS\/#\/$/);
  await expect(page.locator('.trvis-timetable tbody tr[data-row-id]')).toHaveCount(18);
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
  await expect(page.locator('.trvis-timetable tbody tr[data-row-id]')).toHaveCount(18);
});

test('PDF.js worker and fonts are available offline in the Pages build', async ({ page }) => {
  await page.goto('/TRViS/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  const sample = await page.evaluate(async () => (await fetch('/TRViS/sample_data.json')).json());
  Object.assign(sample[0].Works[0], { HasETrainTimetable: true, ETrainTimetableContentType: 3, ETrainTimetableContent: fs.readFileSync('tests/fixtures/timetable.pdf').toString('base64') });
  await page.route('**/*', route => route.abort());
  await page.reload();
  await loadJson(page, { name: 'offline-pdf.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(sample)) });
  await page.getByRole('button', { name: '電車時刻表' }).click();
  await expect(page.locator('.pdf-timetable')).toHaveAttribute('data-rendered', 'true');
  await expect(page.locator('.pdf-pages canvas')).toHaveCount(2);
});
