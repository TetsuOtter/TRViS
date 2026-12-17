import { expect, test } from '../tests/test-fixtures';

test('manual localhost production preview does not start Crashlytics', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: 'http://127.0.0.1:4173', locale: 'ja-JP' });
  try {
    const requests: string[] = [];
    await context.route(/https:\/\/(?:clienttelemetry|firebasetelemetry)[^/]*\//, route => {
      requests.push(route.request().url());
      return route.abort();
    });
    await context.addInitScript(() => {
      localStorage.setItem('trvis-privacy-accepted', 'yes');
      localStorage.setItem('trvis-privacy-version', '2026-12-crashlytics-v1');
    });
    const page = await context.newPage();
    await page.goto('/TRViS/#/settings');
    await expect(page.locator('.settings-page')).toBeVisible();
    await expect(page.locator('iframe[title="Crash reporting"]')).toHaveCount(0);
    expect(requests).toEqual([]);
  } finally { await context.close(); }
});

test('Pages hash routes require privacy consent before mounting protected screens', async ({ page }) => {
  for (const route of ['/TRViS/', '/TRViS/#/settings', '/TRViS/#/']) {
    await page.goto(route);
    await expect(page).toHaveURL(/\/TRViS\/#\/start$/);
    await expect(page.locator('.start-home-privacy-banner')).toBeVisible();
    await expect(page.locator('.app-shell,.settings-page')).toHaveCount(0);
  }
  await page.locator('.start-home-privacy-banner').click();
  await page.getByRole('button', { name: '同意して保存' }).click();
  await page.goto('/TRViS/#/settings');
  await expect(page.locator('.settings-page')).toBeVisible();
});

test('Pages initializes Analytics in the SPA and reloads after confirmed withdrawal', async ({ page }) => {
  const errors: string[] = [];
  let analyticsRequests = 0;
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => { if (response.url().startsWith('http://127.0.0.1:4173/') && response.status() >= 400) errors.push(`HTTP ${response.status()}`); });
  // This test checks production asset paths without sending usage data to Google.
  await page.route(/https:\/\/[^/]*(google|firebase)[^/]*\//, route => {
    if (/firebasetelemetry|clienttelemetry/.test(route.request().url())) return route.fulfill({ json: { samplingRate: 1 } });
    analyticsRequests++; return route.abort();
  });
  await page.addInitScript(() => { if (window === window.top) localStorage.setItem('trvis-privacy-accepted', 'yes'); localStorage.setItem('trvis-privacy-version', '2026-12-crashlytics-v1'); });
  await page.goto('/TRViS/#/start');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await expect(page.locator('iframe')).toHaveCount(0);
  await page.locator('.start-home-links button').first().click();
  await page.getByRole('checkbox', { name: '利用状況の収集を許可する（任意）' }).check();
  await page.getByRole('button', { name: '同意して保存' }).click();
  await expect.poll(() => analyticsRequests).toBeGreaterThan(0);
  const reload = page.waitForEvent('domcontentloaded');
  page.once('dialog', dialog => void dialog.accept());
  await page.locator('.start-home-links button').first().click();
  await page.getByRole('checkbox', { name: '利用状況の収集を許可する（任意）' }).uncheck();
  await page.getByRole('button', { name: '同意して保存' }).click();
  await reload;
  await page.locator('.start-home-links button').first().click();
  await expect(page.getByRole('checkbox', { name: '利用状況の収集を許可する（任意）' })).not.toBeChecked();
  expect(errors).toEqual([]);
});
