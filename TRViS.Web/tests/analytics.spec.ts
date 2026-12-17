import { expect, test, type Page } from './test-fixtures';
import fs from 'node:fs';
const consentKey = 'trvis-analytics-consent-2026-12-v1';
const config = fs.readFileSync('apps/web/src/firebase/firebase-config.ts', 'utf8');
const field = (name: string) => config.match(new RegExp(`${name}:\\s*["']([^"']+)`))![1];
const measurementId = field('measurementId');
async function mockGoogle(page: Page) {
  const requests: string[] = [];
  await page.route(/https:\/\/[^/]*(google|firebase)[^/]*\//, async route => {
    requests.push(route.request().url());
    if (route.request().url().includes('/webConfig')) await route.fulfill({ json: { appId: field('appId'), measurementId } });
    else if (route.request().url().includes('firebaseinstallations.googleapis.com')) await route.fulfill({ json: { fid: 'c123456789012345678901', refreshToken: 'test', authToken: { token: 'test', expiresIn: '604800s' } } });
    else if (route.request().url().includes('/gtag/js')) await route.fulfill({ contentType: 'application/javascript', body: '/* Test collector: never sends events. */' });
    else await route.abort();
  });
  return requests;
}
async function seed(page: Page, analytics?: string) {
  await page.addInitScript(({ consentKey, analytics }) => {
    if (window !== window.top || sessionStorage.getItem('trvis-test-consent-seeded')) return;
    sessionStorage.setItem('trvis-test-consent-seeded', 'yes');
    localStorage.setItem('trvis-privacy-accepted', 'yes');
    localStorage.setItem('trvis-privacy-version', '2026-12-crashlytics-v1');
    if (analytics) localStorage.setItem(consentKey, analytics);
  }, { consentKey, analytics });
}
async function commands(page: Page): Promise<unknown[][]> {
  return page.evaluate(() => Array.from((window as unknown as { dataLayer?: ArrayLike<unknown>[] }).dataLayer ?? [], item => Array.from(item)));
}
const allowLabel = '利用状況の収集を許可する（任意）';
/** Usage-data permission lives in the privacy policy dialog (opened from Home). */
async function openPolicy(page: Page, route = '/start') {
  await page.goto(route);
  await page.locator('.start-home-links button').first().click();
  await expect(page.locator('.privacy-policy-dialog')).toBeVisible();
  await expect(page.getByRole('button', { name: '同意して保存' })).toBeEnabled();
}
const tag = 'script[src*="googletagmanager.com/gtag/js"]';

test('default and legacy placeholder consent never initialize Analytics', async ({ page }) => {
  const requests = await mockGoogle(page);
  await seed(page);
  await page.addInitScript(() => localStorage.setItem('trvis-analytics-enabled', 'yes'));
  await openPolicy(page);
  await expect(page.getByRole('checkbox', { name: allowLabel })).not.toBeChecked();
  await expect(page.locator(tag)).toHaveCount(0);
  await expect(page.locator('iframe')).toHaveCount(0);
  expect(requests).toEqual([]);
});

test('opt in initializes the SDK in the SPA with sanitized page events; confirmed opt out reloads', async ({ page }) => {
  const requests = await mockGoogle(page);
  await seed(page);
  await openPolicy(page, '/start?secret=DO_NOT_SEND');
  await page.getByRole('checkbox', { name: allowLabel }).check();
  await page.getByRole('button', { name: '同意して保存' }).click();
  await expect.poll(async () => (await commands(page)).some(item => item[0] === 'event')).toBe(true);
  const queue = await commands(page);
  expect(queue).toContainEqual(['consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' }]);
  expect(queue).toContainEqual(['config', measurementId, expect.objectContaining({ send_page_view: false, page_referrer: '', allow_google_signals: false, allow_ad_personalization_signals: false })]);
  expect(queue).toContainEqual(['event', 'page_view', expect.objectContaining({ page_title: 'TRViS Web: start', page_location: 'http://127.0.0.1:5173/#/start' })]);
  expect(JSON.stringify(queue)).not.toContain('DO_NOT_SEND');
  await expect(page.locator('iframe')).toHaveCount(0);
  const count = requests.length;
  const reload = page.waitForEvent('domcontentloaded');
  page.once('dialog', dialog => { expect(dialog.message()).toContain('再読み込み'); void dialog.accept(); });
  await page.locator('.start-home-links button').first().click();
  await page.getByRole('checkbox', { name: allowLabel }).uncheck();
  await page.getByRole('button', { name: '同意して保存' }).click();
  await reload;
  await page.locator('.start-home-links button').first().click();
  await expect(page.getByRole('checkbox', { name: allowLabel })).not.toBeChecked();
  await expect(page.locator(tag)).toHaveCount(0);
  expect(requests).toHaveLength(count);
});

test('cancelling Analytics withdrawal preserves permission without reloading', async ({ page }) => {
  await mockGoogle(page); await seed(page, 'granted'); await page.goto('/start');
  await expect.poll(async () => (await commands(page)).some(item => item[0] === 'event')).toBe(true);
  await page.locator('.start-home-links button').first().click();
  await page.evaluate(() => document.body.dataset.documentToken = 'original');
  await page.getByRole('checkbox', { name: allowLabel }).uncheck();
  page.once('dialog', dialog => void dialog.dismiss());
  await page.getByRole('button', { name: '同意して保存' }).click();
  await expect(page.getByRole('checkbox', { name: allowLabel })).toBeChecked();
  await expect(page.locator('body')).toHaveAttribute('data-document-token', 'original');
  expect(await page.evaluate(key => localStorage.getItem(key), consentKey)).toBe('granted');
});

test('Analytics consent alone cannot bypass the policy', async ({ page }) => {
  const requests = await mockGoogle(page);
  await page.addInitScript(key => localStorage.setItem(key, 'granted'), consentKey);
  await page.goto('/settings');
  await expect(page.locator('.start-home-privacy-banner')).toBeVisible();
  await expect(page.locator(tag)).toHaveCount(0);
  expect(requests).toEqual([]);
});

test('cross-tab Analytics withdrawal reloads the active SPA without restarting collection', async ({ page, context }) => {
  await mockGoogle(page); await seed(page, 'granted'); await page.goto('/start');
  await expect.poll(async () => (await commands(page)).some(item => item[0] === 'event')).toBe(true);
  const other = await context.newPage(); await other.goto('/start');
  const reload = page.waitForEvent('domcontentloaded');
  await other.evaluate(key => localStorage.setItem(key, 'denied'), consentKey);
  await reload;
  await page.locator('.start-home-links button').first().click();
  await expect(page.getByRole('checkbox', { name: allowLabel })).not.toBeChecked();
  await expect(page.locator(tag)).toHaveCount(0);
});

test('policy is Japanese and Analytics remains optional when agreeing', async ({ page }) => {
  const requests = await mockGoogle(page); await page.goto('/start');
  await page.locator('.start-home-privacy-banner').click();
  await expect(page.locator('.privacy-document')).toHaveAttribute('lang', 'ja');
  await expect(page.locator('.privacy-document')).toContainText('Firebase Crashlytics');
  await page.getByRole('button', { name: '同意して保存' }).click();
  expect(await page.evaluate(key => localStorage.getItem(key), consentKey)).toBe('denied');
  expect(requests).toEqual([]);
});

test('blocked Analytics never prevents confirmed opt out', async ({ page }) => {
  await seed(page, 'granted'); await openPolicy(page);
  const reload = page.waitForEvent('domcontentloaded');
  page.once('dialog', dialog => void dialog.accept());
  await page.getByRole('checkbox', { name: allowLabel }).uncheck();
  await page.getByRole('button', { name: '同意して保存' }).click(); await reload;
  await page.locator('.start-home-links button').first().click();
  await expect(page.getByRole('checkbox', { name: allowLabel })).not.toBeChecked();
});

test('policy opt in tracks fixed screen categories once in the SPA', async ({ page }) => {
  const requests = await mockGoogle(page); await page.goto('/start');
  await page.locator('.start-home-privacy-banner').click();
  await page.getByRole('checkbox', { name: '利用状況の収集を許可する（任意）' }).check(); expect(requests).toEqual([]);
  await page.getByRole('button', { name: '同意して保存' }).click();
  await expect.poll(async () => (await commands(page)).filter(item => item[0] === 'event').length).toBe(1);
  await page.evaluate(() => { location.hash = '/settings'; });
  await expect.poll(async () => (await commands(page)).filter(item => item[0] === 'event').length).toBe(2);
  expect((await commands(page)).filter(item => item[0] === 'event')).toEqual([
    ['event', 'page_view', expect.objectContaining({ page_title: 'TRViS Web: start' })],
    ['event', 'page_view', expect.objectContaining({ page_title: 'TRViS Web: settings' })],
  ]);
});

test('failed policy load prevents agreement', async ({ page }) => {
  await page.route('**/PrivacyPolicy.md', route => route.fulfill({ status: 503, body: 'unavailable' }));
  await page.goto('/start'); await page.locator('.start-home-privacy-banner').click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('button', { name: '同意して保存' })).toBeDisabled();
});

test('withdrawing Analytics from the policy dialog also confirms and reloads', async ({ page }) => {
  await mockGoogle(page); await seed(page, 'granted'); await page.goto('/start');
  await expect.poll(async () => (await commands(page)).some(item => item[0] === 'event')).toBe(true);
  await page.locator('.start-home-links button').first().click();
  const allow = page.getByRole('checkbox', { name: '利用状況の収集を許可する（任意）' });
  await allow.uncheck();
  page.once('dialog', dialog => void dialog.dismiss());
  await page.getByRole('button', { name: '同意して保存' }).click();
  await expect(allow).toBeChecked();
  await expect(page.getByRole('dialog')).toBeVisible();
  await allow.uncheck();
  const reload = page.waitForEvent('domcontentloaded');
  page.once('dialog', dialog => void dialog.accept());
  await page.getByRole('button', { name: '同意して保存' }).click();
  await reload;
  expect(await page.evaluate(key => localStorage.getItem(key), consentKey)).toBe('denied');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator(tag)).toHaveCount(0);
});

for (const viewport of [{ width: 320, height: 568 }, { width: 568, height: 320 }]) {
  test(`policy controls fit ${viewport.width} × ${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/start');
    await page.locator('.start-home-privacy-banner').click();
    const save = page.getByRole('button', { name: '同意して保存' });
    await expect(save).toBeEnabled();
    const bounds = await save.boundingBox();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport.width);
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(viewport.height);
    await page.getByRole('checkbox', { name: '利用状況の収集を許可する（任意）' }).check();
    await page.getByRole('checkbox', { name: '利用状況の収集を許可する（任意）' }).uncheck();
    expect((await page.locator('.privacy-document').boundingBox())!.height).toBeGreaterThan(80);
  });
}

test.describe('English privacy controls with Japanese policy text', () => {
  test.use({ locale: 'en-US' });
  for (const viewport of [{ width: 320, height: 568 }, { width: 568, height: 320 }, { width: 744, height: 1133 }]) {
    test(`localized controls fit ${viewport.width} × ${viewport.height}`, async ({ page }, testInfo) => {
      const requests = await mockGoogle(page);
      await page.setViewportSize(viewport);
      await page.goto('/start');
      await page.locator('.start-home-privacy-banner').click();
      const dialog = page.getByRole('dialog', { name: 'Privacy Policy' });
      await expect(dialog).toHaveAttribute('lang', 'en');
      await expect(page.locator('.privacy-document')).toHaveAttribute('lang', 'ja');
      await expect(page.locator('.privacy-document h1')).toHaveText('TRViS Web プライバシーポリシー');
      await expect(dialog.getByRole('button', { name: 'Close', exact: true })).toBeVisible();
      await expect(dialog).toContainText('You can change this at any time on this screen.');
      const allow = dialog.getByRole('checkbox', { name: 'Allow usage data collection (optional)', exact: true });
      await expect(allow).not.toBeChecked();
      await allow.check();
      await allow.uncheck();
      const save = dialog.getByRole('button', { name: 'Agree and save', exact: true });
      const box = (await save.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
      expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
      if (viewport.width > viewport.height) {
        const documentBox = (await page.locator('.privacy-document').boundingBox())!;
        const controlsBox = (await page.locator('.privacy-settings').boundingBox())!;
        expect(controlsBox.x).toBeGreaterThanOrEqual(documentBox.x + documentBox.width);
        expect(controlsBox.x + controlsBox.width).toBeLessThanOrEqual(viewport.width);
      }
      expect(await page.locator('.privacy-desc').evaluate(element => element.scrollHeight <= element.clientHeight + 1)).toBe(true);
      await page.screenshot({ path: testInfo.outputPath('english-privacy.png') });
      await save.click();
      await expect(page.locator('.start-home-privacy-banner')).toHaveCount(0);
      await page.locator('.start-home-links button').first().click();
      await expect(page.getByRole('dialog', { name: 'Privacy Policy' })).toContainText('You can change this at any time on this screen.');
      await expect(page.getByRole('checkbox', { name: 'Allow usage data collection (optional)' })).not.toBeChecked();
      await expect(page.getByRole('button', { name: 'Withdraw privacy policy consent' })).toBeVisible();
      expect(requests).toEqual([]);
    });
  }

  test('policy load errors are English and agreement stays disabled', async ({ page }) => {
    await page.route('**/PrivacyPolicy.md', route => route.fulfill({ status: 503, body: 'unavailable' }));
    await page.goto('/start');
    await page.locator('.start-home-privacy-banner').click();
    await expect(page.getByRole('alert')).toHaveText('Could not load the privacy policy. Please reload the page.');
    await expect(page.getByRole('button', { name: 'Agree and save' })).toBeDisabled();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(page.locator('.start-home-privacy-banner')).toBeVisible();
  });
});
