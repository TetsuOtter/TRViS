import { expect, test } from './test-fixtures';

for (const english of [false, true]) test.describe(english ? 'English withdrawal' : 'Japanese withdrawal', () => {
  test.use({ locale: english ? 'en-US' : 'ja-JP' });
  test('policy withdrawal confirms before reloading; cancellation preserves consent', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('/start');
    await page.locator('.start-home-privacy-banner').click();
    await page.getByRole('button', { name: english ? 'Agree and save' : '同意して保存' }).click();
    await page.locator('.start-home-links button').first().click();
    await expect(page.locator('.privacy-policy-dialog')).toBeVisible();
    await page.evaluate(() => document.body.dataset.documentToken = 'original');
    const withdraw = page.getByRole('button', { name: english ? 'Withdraw privacy policy consent' : 'プライバシーポリシーへの同意を取り消す' });
    const bounds = (await withdraw.boundingBox())!;
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(320);
    page.once('dialog', dialog => { expect(dialog.message()).toContain(english ? 'reload' : '再読み込み'); void dialog.dismiss(); });
    await withdraw.click();
    await expect(page.locator('.privacy-policy-dialog')).toBeVisible();
    await expect(page.locator('body')).toHaveAttribute('data-document-token', 'original');
    expect(await page.evaluate(() => localStorage.getItem('trvis-privacy-accepted'))).toBe('yes');
    const reload = page.waitForEvent('domcontentloaded');
    page.once('dialog', dialog => void dialog.accept());
    await withdraw.click();
    await reload;
    await expect(page.locator('.start-home-privacy-banner')).toBeVisible();
    await expect(page.locator('.settings-page,.app-shell')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('trvis-privacy-accepted'))).toBeNull();
    expect(await page.evaluate(() => localStorage.getItem('trvis-analytics-consent-2026-12-v1'))).toBe('denied');
    await expect(page.locator('iframe')).toHaveCount(0);
  });
});
