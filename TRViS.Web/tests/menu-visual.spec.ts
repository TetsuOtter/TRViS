import { test, expect, seedTimetable } from './test-fixtures';

// Browser selects and MAUI native Pickers have separate visual baselines.
for (const device of ['iphone', 'ipad-mini-a17'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    for (const lang of ['ja', 'en'] as const) {
      test.describe(`menu ${device} ${theme} ${lang}`, () => {
        test.use({ locale: lang === 'ja' ? 'ja-JP' : 'en-US' });
        test(`selection menu ${device} ${theme} ${lang}`, async ({ page }) => {
          await page.setViewportSize(device === 'iphone' ? { width: 852, height: 393 } : { width: 744, height: 1133 });
          await page.emulateMedia({ colorScheme: theme });
          await seedTimetable(page);
          await page.addInitScript(({ theme }) => {
            localStorage.setItem('trvis-theme', theme);
            localStorage.setItem('trvis-privacy-accepted', 'yes');
            localStorage.setItem('trvis-privacy-version', '2026-12-crashlytics-v1');
          }, { theme });
          await page.goto('/?testClock=09%3A41%3A00');
          await page.getByRole('button', { name: 'メニュー', exact: true }).click();
          await expect(page.locator('#group-select')).toBeVisible();
          await expect(page.locator('#work-select')).toBeVisible();
          await expect(page.locator('.train-route').first()).toHaveText('駅１(01:25) ~ 駅１５(01:23)');
          await expect(page).toHaveScreenshot(`selection-menu-${device}-${theme}-${lang}.png`, {
            animations: 'disabled', maxDiffPixelRatio: 0.001,
          });
        });
      });
    }
  }
}
