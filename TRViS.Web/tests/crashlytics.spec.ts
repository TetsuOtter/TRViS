import { expect, test, crashTelemetryPattern } from './test-fixtures';

test('uncaught errors and rejected promises reach the real Crashlytics SDK with sanitized stacks', async ({ page, context }) => {
  const payloads: string[] = [];
  const destinations: string[] = [];
  await context.route(crashTelemetryPattern, async route => {
    if (route.request().method() === 'POST') payloads.push(route.request().postData() ?? '');
    destinations.push(route.request().url());
    await route.fulfill({ json: { samplingRate: 1, enablementState: 'TELEMETRY_ENABLEMENT_STATE_ENABLED' } });
  });
  await page.addInitScript(() => {
    if (window !== window.top) return;
    localStorage.setItem('trvis-privacy-accepted', 'yes');
    localStorage.setItem('trvis-privacy-version', '2026-12-crashlytics-v1');
  });
  await page.goto('/settings?token=PRIVATE_VALUE#/settings');
  await expect(page.locator('iframe')).toHaveCount(0);

  await page.evaluate(() => {
    const error = new TypeError('PRIVATE_VALUE timetable filename');
    error.stack = `TypeError: PRIVATE_VALUE\n    at PRIVATE_VALUE (${location.origin}/assets/app-fixture.js?token=PRIVATE_VALUE:12:34)\n    at remote (https://PRIVATE_VALUE.example/private.js:1:2)`;
    window.dispatchEvent(new ErrorEvent('error', { error }));
  });
  await expect.poll(() => payloads.join('')).toContain('Unhandled application error');
  expect(payloads.join('')).toContain('TypeError');
  expect(payloads.join('')).toContain('/assets/app-fixture.js:12:34');
  expect(payloads.join('')).not.toContain('PRIVATE_VALUE');
  await page.evaluate(() => window.dispatchEvent(new PromiseRejectionEvent('unhandledrejection', {
    promise: Promise.resolve(), reason: new RangeError('PRIVATE_REJECTION'),
  })));
  await expect.poll(() => payloads.join('')).toContain('RangeError');
  expect(payloads.join('')).not.toContain('PRIVATE_REJECTION');
  expect(destinations.every(url => url.startsWith('http://127.0.0.1:5173/__trvis_crashlytics_test__/'))).toBe(true);
});

test('no SDK or telemetry before current policy agreement; removing agreement stops reporting', async ({ page, context }) => {
  let requests = 0;
  await context.route(crashTelemetryPattern, async route => {
    requests++;
    await route.fulfill({ json: { samplingRate: 1 } });
  });
  await page.goto('/settings');
  await expect(page.locator('.start-home-privacy-banner')).toBeVisible();
  await expect(page.locator('iframe')).toHaveCount(0);
  expect(requests).toBe(0);
  await page.locator('.start-home-privacy-banner').click();
  await page.getByRole('button', { name: '同意して保存' }).click();
  await page.evaluate(() => window.dispatchEvent(new ErrorEvent('error', { error: new Error('Mock verification') })));
  await expect.poll(() => requests).toBeGreaterThan(0);
  await page.evaluate(() => {
    localStorage.removeItem('trvis-privacy-accepted');
    window.dispatchEvent(new StorageEvent('storage', { key: 'trvis-privacy-accepted', newValue: null }));
  });
  await expect(page.locator('iframe')).toHaveCount(0);
  const count = requests;
  await page.evaluate(() => window.dispatchEvent(new ErrorEvent('error', { error: new Error('Must not report') })));
  await expect(page.locator('.start-home-privacy-banner')).toBeVisible();
  expect(requests).toBe(count);
});

test('unavailable telemetry cannot prevent timetable use', async ({ page, context }) => {
  await context.route(crashTelemetryPattern, route => route.abort());
  await page.addInitScript(() => {
    localStorage.setItem('trvis-privacy-accepted', 'yes');
    localStorage.setItem('trvis-privacy-version', '2026-12-crashlytics-v1');
  });
  await page.goto('/');
  await expect(page.locator('.empty-state')).toContainText('時刻表が開かれていません');
  await expect(page.locator('iframe')).toHaveCount(0);
});

test('manual local development stays disabled without the test fixture override', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: 'http://127.0.0.1:5173', locale: 'ja-JP' });
  try {
    let requests = 0;
    await context.route(crashTelemetryPattern, route => { requests++; return route.abort(); });
    await context.addInitScript(() => {
      localStorage.setItem('trvis-privacy-accepted', 'yes');
      localStorage.setItem('trvis-privacy-version', '2026-12-crashlytics-v1');
    });
    const page = await context.newPage();
    await page.goto('/settings');
    await expect(page.locator('.settings-page')).toBeVisible();
    await expect(page.locator('iframe[title="Crash reporting"]')).toHaveCount(0);
    await page.evaluate(() => window.dispatchEvent(new ErrorEvent('error', { error: new Error('Local test') })));
    expect(requests).toBe(0);
  } finally { await context.close(); }
});

test('test mode never contacts production even when export network mocks are removed', async ({ page, context }) => {
  await context.unroute(crashTelemetryPattern);
  const googleRequests: string[] = [];
  const localRequests: string[] = [];
  await context.route(/https:\/\/(?:clienttelemetry|firebasetelemetry)[^/]*\//, route => {
    googleRequests.push(route.request().url());
    return route.abort();
  });
  page.on('request', request => { if (request.url().includes('/__trvis_crashlytics_test__/')) localRequests.push(request.url()); });
  await page.addInitScript(() => {
    localStorage.setItem('trvis-privacy-accepted', 'yes');
    localStorage.setItem('trvis-privacy-version', '2026-12-crashlytics-v1');
  });
  await page.goto('/settings');
  await page.evaluate(() => window.dispatchEvent(new ErrorEvent('error', { error: new Error('Mock transport failure') })));
  await expect.poll(() => localRequests.length).toBeGreaterThan(0);
  expect(googleRequests).toEqual([]);
  await expect(page.locator('.settings-page')).toBeVisible();
});
