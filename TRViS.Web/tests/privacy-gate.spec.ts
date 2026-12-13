import { expect, test } from './test-fixtures';

test('previous policy agreement requires renewed consent before Crashlytics starts', async ({ page }) => {
  await page.addInitScript(() => {
    if (window !== window.top) return;
    localStorage.setItem('trvis-privacy-accepted', 'yes');
    localStorage.setItem('trvis-analytics-consent-2026-12-v1', 'granted');
  });
  await page.goto('/settings');
  await expect(page.locator('.start-home-privacy-banner')).toBeVisible();
  await expect(page.locator('iframe')).toHaveCount(0);
  await page.locator('.start-home-privacy-banner').click();
  await expect(page.locator('.privacy-document')).toContainText('Firebase Crashlytics');
  // Keep Analytics off; agreeing enables crash reporting independently.
  await page.getByRole('checkbox', { name: '利用状況の収集を許可する（任意）' }).uncheck();
  await page.getByRole('button', { name: '同意して保存' }).click();
  await expect(page.locator('iframe')).toHaveCount(0);
  await expect(page.locator('iframe[title="利用状況の収集"]')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('trvis-privacy-version'))).toBe('2026-12-crashlytics-v1');
});

for (const route of ['/', '/settings', '/#/settings', '/?seedNotification=1#/', '/#/unknown']) {
  test(`unaccepted privacy policy blocks direct access to ${route}`, async ({ page }) => {
    await page.goto(route);
    await expect(page).toHaveURL(/\/start$/);
    await expect(page.locator('.start-home-privacy-banner')).toBeVisible();
    await expect(page.locator('.app-shell,.settings-page,.horizontal-app-page')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('trvis-privacy-accepted'))).toBeNull();
  });
}

test('closing the policy keeps the gate closed, explicit agreement enables navigation', async ({ page }) => {
  await page.goto('/settings');
  await page.locator('.start-home-privacy-banner').click();
  await page.getByRole('dialog').getByRole('button', { name: '閉じる', exact: true }).click();
  await page.evaluate(() => { location.hash = '/settings'; });
  await expect(page.locator('.start-home-privacy-banner')).toBeVisible();
  await expect(page.locator('.settings-page')).toHaveCount(0);
  await page.locator('.start-home-privacy-banner').click();
  await page.getByRole('button', { name: '同意して保存' }).click();
  await expect(page.locator('.start-home-privacy-banner')).toHaveCount(0);
  await page.getByRole('button', { name: 'デモデータで開始' }).click();
  await page.locator('.start-home-group-list button').first().click();
  await page.getByRole('button', { name: '開く', exact: true }).click();
  await expect(page.locator('.trvis-timetable tr[data-row-id]')).toHaveCount(18);
  await page.goto('/settings');
  await expect(page.locator('.settings-page')).toBeVisible();
});

for (const route of ['/settings', '/start']) test(`removing consent in another tab closes ${route}`, async ({ page }) => {
  await page.goto('/start');
  await page.locator('.start-home-privacy-banner').click();
  await page.getByRole('button', { name: '同意して保存' }).click();
  await page.goto(route);
  if (route === '/settings') await expect(page.locator('.settings-page')).toBeVisible();
  else await page.getByRole('button', { name: 'デモデータで開始' }).click();
  await page.evaluate(() => {
    localStorage.removeItem('trvis-privacy-accepted');
    window.dispatchEvent(new StorageEvent('storage', { key: 'trvis-privacy-accepted', newValue: null }));
  });
  await expect(page).toHaveURL(/\/start$/);
  await expect(page.locator('.settings-page')).toHaveCount(0);
  await expect(page.locator('.start-home-privacy-banner')).toBeVisible();
});
