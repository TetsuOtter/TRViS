import { test, expect, seedTimetable } from './test-fixtures';
import { PNG } from 'pngjs';
for (const width of [393, 744]) for (const theme of ['light', 'dark']) test(`between-station box paints through the next row at ${width}px in ${theme}`, async ({ page }) => {
  await seedTimetable(page);
  await page.addInitScript(theme => { localStorage.setItem('trvis-privacy-accepted', 'yes'); localStorage.setItem('trvis-privacy-version', '2026-12-crashlytics-v1'); localStorage.setItem('trvis-theme', theme); }, theme);
  await page.setViewportSize({ width, height: 1000 });
  await page.goto('/'); await page.locator('.native-start').click();
  const first = page.locator('tr[data-row-id="1"]');
  await first.locator('th').click();
  const marker = first.locator('.location-marker-box');
  const box = (await marker.boundingBox())!;
  const next = (await page.locator('tr[data-row-id="2"] .drive-time').boundingBox())!;
  // The native box spans from the current station's centre to the next one's.
  expect(box.y + box.height).toBeCloseTo(next.y + next.height / 2, 0);
  const png = PNG.sync.read(await page.screenshot({ path: test.info().outputPath('between-stations.png') }));
  const offset = (Math.floor(next.y + 8) * png.width + Math.floor(box.x + box.width / 2)) * 4;
  expect([...png.data.subarray(offset, offset + 3)]).toEqual([0, 136, 0]);
  await expect(marker).toBeVisible();
});
