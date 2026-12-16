import { expect, test } from './test-fixtures';

const consented = () => {
  localStorage.setItem('trvis-privacy-accepted', 'yes');
  localStorage.setItem('trvis-privacy-version', '2026-12-crashlytics-v1');
};
const legacy = '.sidebar-footer, .empty-state, .brand, .app-header .button.primary';

for (const viewport of [{ width: 393, height: 852 }, { width: 852, height: 393 }, { width: 768, height: 1024 }, { width: 1280, height: 800 }]) {
  for (const route of ['/', '/#/']) {
    test(`consented visitor without a timetable sees Home at ${route} ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.addInitScript(consented);
      await page.goto(route);
      await expect(page.locator('.start-home-main-actions')).toBeVisible();
      await expect(page.locator('.app-shell')).toHaveCount(0);
      await expect(page.locator(legacy)).toHaveCount(0);
    });
  }
}

for (const viewport of [{ width: 393, height: 852 }, { width: 852, height: 393 }]) {
  test(`loaded timetable uses only the DTAC shell at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.addInitScript(consented);
    await page.goto('/start');
    await page.locator('.start-home-demo').click();
    await page.locator('.start-home-group-list button').filter({ hasText: 'WorkGroup1' }).click();
    await page.getByRole('button', { name: '開く' }).click();
    await expect(page.locator('.app-shell')).toBeVisible();
    await expect(page.locator('.tablet-menu')).toBeVisible();
    await expect(page.locator(legacy)).toHaveCount(0);
    await expect(page.getByText('JSONを開く')).toHaveCount(0);
    await expect(page.getByText('TRViS Web')).toHaveCount(0);
  });
}

test('settings button is hidden until the privacy policy is agreed', async ({ page }) => {
  await page.goto('/start');
  await expect(page.locator('.start-home-privacy-banner')).toBeVisible();
  await expect(page.locator('.start-home-settings')).toHaveCount(0);
  await page.locator('.start-home-privacy-banner').click();
  await page.getByRole('button', { name: '同意して保存' }).click();
  await expect(page.locator('.start-home-settings')).toBeVisible();
});

test('settings only lists options that take effect', async ({ page }) => {
  await page.addInitScript(consented);
  await page.goto('/settings');
  await expect(page.locator('.settings-page')).toBeVisible();
  for (const text of ['ログファイル', 'Log File', '利用状況', 'usage data', '画面OFF', '地図を表示']) await expect(page.locator('.settings-page')).not.toContainText(text);
  await expect(page.locator('.analytics-preferences')).toHaveCount(0);
});

test('language chosen in settings is applied to Home', async ({ page }) => {
  await page.addInitScript(consented);
  await page.goto('/settings');
  await page.getByLabel('言語').selectOption('en');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect(page.getByLabel('Language')).toHaveValue('en');
  await page.getByRole('link', { name: 'Back' }).click();
  await expect(page.locator('.start-home-main-actions .server')).toContainText('Load from Server');
  await page.reload();
  await expect(page.locator('.start-home-main-actions .server')).toContainText('Load from Server');
});

for (const viewport of [{ width: 393, height: 852 }, { width: 852, height: 393 }, { width: 744, height: 1133 }, { width: 1280, height: 800 }, { width: 1280, height: 852 }, { width: 360, height: 640 }]) {
  for (const loaded of [false, true]) {
    test(`Home footer links never overlap buttons at ${viewport.width}x${viewport.height}${loaded ? ' (timetable loaded)' : ''}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.addInitScript(consented);
      await page.goto('/start');
      if (loaded) await page.locator('.start-home-demo').click();
      await expect(page.locator('.start-home-links')).toBeVisible();
      const overlaps = await page.evaluate(() => {
        const rect = (element: Element) => element.getBoundingClientRect();
        const links = [...document.querySelectorAll('.start-home-links button, .start-home-version')].map(rect);
        const others = [...document.querySelectorAll('.start-home-main-actions button, .start-home-demo, .start-home-work-actions button, .start-home-group-list, .start-home-work-list, .start-home-source')]
          .filter(element => getComputedStyle(element).visibility !== 'hidden').map(rect).filter(box => box.width > 0 && box.height > 0);
        return links.flatMap(link => others.filter(box => link.right > box.left && link.left < box.right && link.bottom > box.top && link.top < box.bottom)).length;
      });
      expect(overlaps).toBe(0);
    });
  }
}

for (const viewport of [{ width: 393, height: 852 }, { width: 852, height: 393 }, { width: 1280, height: 800 }]) {
  test(`DTAC menu has a Home button that returns to Home at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.addInitScript(consented);
    await page.goto('/start');
    await page.locator('.start-home-demo').click();
    await page.locator('.start-home-group-list button').filter({ hasText: 'WorkGroup1' }).click();
    await page.getByRole('button', { name: '開く' }).click();
    await expect(page.locator('.app-shell')).toBeVisible();
    await page.locator('.tablet-menu').click();
    await page.getByRole('button', { name: 'ホーム' }).click();
    await expect(page.locator('.start-home-main-actions, .start-home-loaded').first()).toBeVisible();
    await expect(page.locator('.app-shell')).toHaveCount(0);
  });
}
