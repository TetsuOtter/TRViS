import { test, expect, seedTimetable } from './test-fixtures';
for (const viewport of [{ width: 393, height: 1000 }, { width: 744, height: 1000 }, { width: 852, height: 393 }]) test(`location changes scroll the actual timetable viewport at ${viewport.width}x${viewport.height}`, async ({ page }) => {
  await seedTimetable(page);
  await page.addInitScript(() => { localStorage.setItem('trvis-privacy-accepted', 'yes'); localStorage.setItem('trvis-privacy-version', '2026-12-crashlytics-v1'); });
  await page.setViewportSize(viewport); await page.goto('/');
  const outer = viewport.width <= 650 || viewport.height <= 500;
  const scroller = page.locator(outer ? '.trvis-vertical-content' : '.trvis-scroll-content');
  const other = page.locator(outer ? '.trvis-scroll-content' : '.trvis-vertical-content');
  const appBar = await page.locator('.title-bar').boundingBox();
  await page.locator('.native-start').click();
  const target = page.locator('tr[data-row-id="12"]');
  const wanted = await target.evaluate(row => {
    const host = row.closest('.trvis-scroll-content')! as HTMLElement;
    const viewport = getComputedStyle(host).overflowY === 'visible' ? host.closest('.trvis-vertical-content')! as HTMLElement : host;
    const box = row.getBoundingClientRect();
    const header = row.closest('table')!.tHead!.getBoundingClientRect().height;
    return Math.max(0, Math.min(viewport.scrollHeight - viewport.clientHeight, viewport.scrollTop + box.top - viewport.getBoundingClientRect().top - header - box.height));
  });
  // DOM activation avoids Playwright's own scrollIntoView hiding a missing app scroll.
  await target.locator('th').evaluate(element => (element as HTMLElement).click());
  await expect(target).toHaveClass(/location-station/);
  await expect.poll(async () => Math.abs(await scroller.evaluate(element => element.scrollTop) - wanted)).toBeLessThan(1);
  expect(wanted).toBeGreaterThan(0);
  expect(await other.evaluate(element => element.scrollTop)).toBe(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect(await page.locator('.title-bar').boundingBox()).toEqual(appBar);
  await expect(target.locator('.location-marker-box')).toBeInViewport();
  const manualTop = await scroller.evaluate(element => { element.scrollTo({ top: element.scrollTop - 40, behavior: 'instant' }); return element.scrollTop; });
  await target.locator('th').evaluate(element => (element as HTMLElement).click());
  await expect(target).toHaveClass(/location-between/);
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  expect(await scroller.evaluate(element => element.scrollTop)).toBe(manualTop);
  await page.locator('tr[data-row-id="1"] th').evaluate(element => (element as HTMLElement).click());
  await expect.poll(() => scroller.evaluate(element => element.scrollTop)).toBe(0);
});

test('GPS moving to another station scrolls without a row tap', async ({ page, context }) => {
  await seedTimetable(page);
  await page.addInitScript(() => { localStorage.setItem('trvis-privacy-accepted', 'yes'); localStorage.setItem('trvis-privacy-version', '2026-12-crashlytics-v1'); });
  await context.grantPermissions(['geolocation']); await context.setGeolocation({ latitude: 35.65, longitude: 139.75 });
  await page.setViewportSize({ width: 744, height: 1000 }); await page.goto('/');
  await page.locator('.native-start').click(); await page.locator('.native-operation-switch button').first().click();
  await expect(page.locator('tr[data-row-id="1"]')).toHaveClass(/location-station/);
  await expect(page.locator('tr[data-row-id="1"]')).toHaveClass(/current/);
  await context.setGeolocation({ latitude: 35.7, longitude: 139.79 });
  await expect(page.locator('tr[data-row-id="6"]')).toHaveClass(/location-station/);
  await expect(page.locator('.native-operation-switch button').first()).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => page.locator('.trvis-scroll-content').evaluate(element => element.scrollTop)).toBeGreaterThan(200);
  await expect(page.locator('tr[data-row-id="6"] .location-marker-box')).toBeInViewport();
});
