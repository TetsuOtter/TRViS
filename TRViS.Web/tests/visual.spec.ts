import { expect, test } from '@playwright/test';

test('timetable rendering differs by at most 5% of pixels', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '試単9091' })).toBeVisible();
  await expect(page.locator('.trvis-timetable tbody tr')).toHaveCount(18);
  await expect(page.locator('.trvis-viewer')).toHaveScreenshot('timetable-light.png', { maxDiffPixelRatio: 0.05, animations: 'disabled' });
});

test('dark timetable rendering differs by at most 5% of pixels', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '試単9091' })).toBeVisible();
  await page.getByRole('button', { name: '外観を切り替える' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('.trvis-viewer')).toHaveScreenshot('timetable-dark.png', { maxDiffPixelRatio: 0.05, animations: 'disabled' });
});

test('iPad layout rendering differs by at most 5% of pixels', async ({ page }) => {
  await page.setViewportSize({ width: 744, height: 1133 });
  await page.goto('/');
  await expect(page.locator('.trvis-timetable tbody tr')).toHaveCount(18);
  await expect(page).toHaveScreenshot('timetable-ipad-light.png', { maxDiffPixelRatio: 0.05, animations: 'disabled' });
});
