import { test, expect, seedTimetable } from './test-fixtures';
import fs from 'node:fs';
test.beforeEach(async ({ page }) => {
  await seedTimetable(page);
  await page.addInitScript(() => { localStorage.setItem('trvis-privacy-accepted', 'yes'); localStorage.setItem('trvis-privacy-version', '2026-12-crashlytics-v1'); });
});
for (const theme of ['light', 'dark']) test(`location marker and marker-mode button follow native states in ${theme}`, async ({ page }) => {
  await page.addInitScript(theme => localStorage.setItem('trvis-theme', theme), theme);
  await page.goto('/');
  await expect(page.locator('.location-marker-box')).toHaveCount(0);
  await page.locator('.native-start').click();
  const first = page.locator('.trvis-timetable tr[data-row-id="1"]');
  await expect(first.getByRole('img', { name: '現在位置（駅）', exact: true })).toHaveCSS('background-color', 'rgb(0, 136, 0)');
  await expect(first.locator('.drive-time')).toHaveCSS('color', 'rgb(255, 255, 255)');
  await first.locator('th').click();
  await expect(first.getByRole('img', { name: '現在位置（駅間）', exact: true })).toBeVisible();
  await expect(first).toHaveClass(/location-between/);
  await first.locator('th').click(); await expect(first).toHaveClass(/location-station/);
  const next = page.locator('.trvis-timetable tr[data-row-id="2"]'); await next.locator('th').click();
  await expect(next.getByRole('img', { name: '現在位置（駅）', exact: true })).toBeVisible();
  await expect(page.locator('.location-marker-box')).toHaveCount(1);
  const last = page.locator('.trvis-timetable tr[data-row-id="18"]');
  await last.locator('th').click(); await last.locator('th').click();
  await expect(last).toHaveClass(/location-station/);
  await expect(page.locator('.location-between')).toHaveCount(0);
  const header = page.getByRole('button', { name: 'マーカー', exact: true }); await header.click();
  await expect(header).toHaveCSS('background-color', 'rgb(17, 85, 17)');
  await expect(header).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(header.locator('.trvis-material-icon')).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(header).toHaveCSS('outline-width', '0px');
  await page.getByRole('dialog', { name: 'マーカー設定' }).getByRole('button', { name: '閉じる' }).click();
  await header.click(); await page.locator('.native-start').click();
  await expect(page.locator('.location-marker-box')).toHaveCount(0);
  await page.locator('.after-arrive').scrollIntoViewIfNeeded();
  await expect(page.locator('.after-arrive b')).toHaveCSS('background-color', theme === 'dark' ? 'rgb(61, 61, 61)' : 'rgb(221, 221, 221)');
});

test('Hako recalculates columns and falls back to a list when blank station columns cannot fit', async ({ page }) => {
  const data = JSON.parse(fs.readFileSync('apps/web/public/sample_data.json', 'utf8'));
  const group = data.find((group: { Id: string }) => group.Id === 'hako-diagram-test');
  await page.goto('/'); await page.locator('input[type=file]').setInputFiles({ name: 'diagram.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify([group])) });
  const selectWork = async (id: string) => {
    await page.getByRole('button', { name: 'メニュー', exact: true }).click(); await page.locator('#work-select').selectOption(id); await page.getByRole('button', { name: 'メニュー', exact: true }).click();
  };
  await selectWork('hako-diagram-8stations'); await page.getByRole('tab', { name: '簡易ハコ' }).click();
  const hako = page.locator('.trvis-hako');
  await page.setViewportSize({ width: 744, height: 900 }); await expect(hako).toHaveAttribute('data-layout', 'simple');
  await expect(page.locator('.hako-simple-route .hako-train-button').first()).toHaveCSS('height', '34px');
  await page.setViewportSize({ width: 850, height: 900 }); await expect(hako).toHaveAttribute('data-layout', 'diagram');
  await expect(page.locator('.hako-diagram-header')).toBeVisible();
  await expect(page.locator('.hako-simple-header')).toBeHidden();
  await expect(page.locator('.hako-vertical-station')).toHaveCount(8);
  const positions = await page.locator('.hako-vertical-station').evaluateAll(elements => elements.map(element => parseFloat((element as HTMLElement).style.left)));
  for (let index = 1; index < positions.length; index++) expect(positions[index] - positions[index - 1]).toBeGreaterThanOrEqual(76);
  const count = await page.locator('.hako-grid-line').count();
  await page.setViewportSize({ width: 1440, height: 900 }); await expect.poll(() => page.locator('.hako-grid-line').count()).toBeGreaterThan(count);
  await selectWork('hako-diagram-7stations'); await page.setViewportSize({ width: 744, height: 900 }); await expect(hako).toHaveAttribute('data-layout', 'diagram');
});

for (const width of [320, 393]) test(`Linear train buttons stay within their list column at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 }); await page.goto('/');
  await page.getByRole('button', { name: 'メニュー', exact: true }).click(); await page.getByLabel('仕業グループ').selectOption('hako-order-test'); await page.getByRole('button', { name: 'メニュー', exact: true }).click();
  await page.getByRole('tab', { name: '簡易ハコ' }).click();
  const hako = page.locator('.trvis-hako');
  await expect(hako).toHaveAttribute('data-layout', width === 320 ? 'simple' : 'diagram');
  const bounds = await page.locator(width === 320 ? '.hako-simple-route' : '.hako-diagram-row').evaluateAll(rows => rows.map(row => {
    const region = (row.closest('.hako-body') as HTMLElement).getBoundingClientRect();
    const button = row.querySelector('button')!.getBoundingClientRect();
    return { fits: button.left >= region.left && button.right <= region.right, height: button.height };
  }));
  expect(bounds.length).toBe(3); expect(bounds.every(bound => bound.fits && bound.height <= 68)).toBe(true);
});
