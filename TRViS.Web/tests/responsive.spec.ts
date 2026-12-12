import { expect, test, seedTimetable } from './test-fixtures';

test.beforeEach(async ({ page }) => {
  await seedTimetable(page);
  await page.addInitScript(() => { localStorage.setItem('trvis-privacy-accepted', 'yes'); localStorage.setItem('trvis-privacy-version', '2026-12-crashlytics-v1'); });
});

for (const width of [320, 393, 567, 568, 650, 667, 735, 736, 744, 850, 1024, 1440]) {
  for (const theme of ['light', 'dark']) {
    test(`TRViS controls and timetable at ${width}px in ${theme}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript(value => localStorage.setItem('trvis-theme', value), theme);
      await page.goto('/?testClock=09%3A41%3A00');
      await expect(page.locator('.trvis-timetable tbody tr[data-row-id]')).toHaveCount(18);
      await expect(page.getByRole('button', { name: 'メニュー', exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: '運行開始' })).toBeVisible();
      await expect(page.getByRole('button', { name: '列車情報を開く' })).toBeVisible();
      await expect(page.getByRole('button', { name: '注意事項を開く' })).toBeVisible();
      await expect(page.locator('.brand')).toBeHidden();
      await expect(page.locator('.sidebar')).toBeHidden();
      await expect(page.locator('.trvis-timetable .native-time').first()).toBeVisible();
      await expect(page.locator('.trvis-timetable thead th').nth(5)).toBeVisible({ visible: width >= 736 });
      await expect(page.locator('.trvis-timetable thead th').nth(6)).toBeVisible({ visible: width >= 568 });
      const geometry = await page.locator('.trvis-timetable').evaluate(table => ({
        tableWidth: table.getBoundingClientRect().width,
        viewportWidth: innerWidth,
        documentWidth: document.documentElement.scrollWidth,
      }));
      expect(geometry.tableWidth).toBeLessThanOrEqual(width + 1);
      expect(geometry.documentWidth).toBe(geometry.viewportWidth);
      if (width <= 650 || width >= 851) {
        const notes = await page.locator('.trvis-native-notes').boundingBox();
        expect(notes!.y + notes!.height).toBe(900);
      }
      await page.screenshot({ path: testInfo.outputPath('timetable.png'), fullPage: true });
      await page.getByRole('button', { name: '列車情報を開く' }).click();
      await expect(page.locator('.trvis-native-preface>div').first()).toBeVisible();
      await page.getByRole('button', { name: '注意事項を開く' }).click();
      await expect(page.locator('.trvis-native-notes .remarks-content')).toBeVisible();
      await page.getByRole('button', { name: 'メニュー', exact: true }).click();
      await expect(page.getByLabel('仕業グループ')).toBeVisible();
      await page.getByRole('button', { name: 'メニュー', exact: true }).click();
      await page.getByRole('tab', { name: '簡易ハコ' }).click();
      await expect(page.locator('.trvis-hako')).toBeVisible();
      await page.screenshot({ path: testInfo.outputPath('hako.png'), fullPage: true });
    });
  }
}

test('resizing updates info-row spans along with the visible timetable columns', async ({ page }) => {
  await page.goto('/');
  const info = page.locator('.trvis-timetable .info-text').first();
  for (const [width, columns] of [[744, 6], [568, 5], [393, 4], [1440, 6]]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(info).toHaveAttribute('colspan', String(columns));
  }
});
