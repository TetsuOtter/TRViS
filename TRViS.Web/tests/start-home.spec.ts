import { expect, test } from '@playwright/test';

test('mobile dark start screen requires privacy consent before loading demo data', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/start');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('.start-home-privacy-banner')).toBeVisible();
  await expect(page.locator('.start-home-demo')).toBeHidden();
  await page.locator('.start-home-privacy-banner').click();
  await page.getByRole('button', { name: '同意して保存' }).click();
  await expect(page.locator('.start-home-privacy-banner')).toHaveCount(0);
  await page.locator('.start-home-demo').click();
  await expect(page.locator('.start-home-group-list button')).toHaveCount(4);
  await page.reload();
  await expect(page.locator('.start-home-privacy-banner')).toHaveCount(0);
});

test('mobile portrait dialogs remain usable in light mode', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto('/start');
  await page.locator('.start-home-privacy-banner').click();
  await page.getByRole('button', { name: '同意して保存' }).click();
  await page.locator('.start-home-main-actions .server').click();
  await expect(page.locator('.connect-server-dialog')).toBeVisible();
  await expect(page.locator('.connect-server-heading button')).toHaveText('\ue5cd');
  await expect(page.locator('.connect-server-submit')).toBeVisible();
  await page.locator('.connect-server-heading button').click();
  await page.locator('.start-home-main-actions .file').click();
  await expect(page.locator('.select-file-dialog')).toBeVisible();
  await expect(page.locator('.select-file-heading button')).toHaveText('\ue5cd');
  await expect(page.locator('.select-file-download')).toHaveText('\ue2c4');
  await expect(page.locator('.select-file-actions button').first().locator('.web-material-icon')).toHaveText('\ue2c8');
  await expect(page.locator('.select-file-actions button').last().locator('.web-material-icon')).toHaveText('\ue89e');
  await expect(page.locator('.select-file-actions button').first()).toBeVisible();
});

test('third-party licenses list shipped npm packages and fonts', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto('/start');
  await page.getByRole('button', { name: 'サードパーティライセンス' }).click();
  await expect(page.locator('.third-party-list button')).toHaveCount(5);
  await expect(page.locator('.third-party-list button span')).toHaveText(['Material Icons', 'Noto Sans JP', 'react', 'react-dom', 'scheduler']);
  await page.locator('.third-party-list button').filter({ hasText: 'react-dom' }).click();
  await expect(page.locator('.third-party-detail pre')).toContainText('MIT License');
  await page.locator('.third-party-list button').filter({ hasText: 'Noto Sans JP' }).click();
  await expect(page.locator('.third-party-detail pre')).toContainText('SIL OPEN FONT LICENSE');
});

test('mobile portrait start actions wrap inside the iOS button layout', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.addInitScript(() => localStorage.setItem('trvis-privacy-accepted', 'yes'));
  await page.goto('/start');
  const layout = await page.locator('.start-home-main-actions').evaluate(actions => {
    const server = actions.querySelector('button.server')!;
    const scan = actions.querySelector('button.scan')!;
    const file = actions.querySelector('button.file')!;
    const icon = server.querySelector('.start-home-material')!;
    const label = server.querySelector('span:last-child')!;
    const bounds = (element: Element) => element.getBoundingClientRect();
    return {
      server: bounds(server), scan: bounds(scan), file: bounds(file),
      icon: bounds(icon), label: bounds(label),
      scanLabelDisplay: getComputedStyle(scan.querySelector('span:last-child')!).display,
    };
  });
  expect(layout.server.width).toBeCloseTo(237, 0);
  expect(layout.scan.width).toBeCloseTo(84, 0);
  expect(layout.file.width).toBeCloseTo(333, 0);
  expect(layout.icon.left).toBeGreaterThan(layout.server.left);
  expect(layout.label.right).toBeLessThanOrEqual(layout.server.right);
  expect(layout.label.height).toBeGreaterThan(30);
  expect(layout.scanLabelDisplay).toBe('none');
  await expect(page.getByRole('button', { name: 'スキャン' })).toBeVisible();
});

test('start and home use the MAUI Material Icons glyphs', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.addInitScript(() => localStorage.setItem('trvis-privacy-accepted', 'yes'));
  await page.goto('/start');
  await expect(page.locator('.start-home-main-actions .server .start-home-material')).toHaveText('\ue875');
  await expect(page.locator('.start-home-main-actions .scan .start-home-material')).toHaveText('\uf206');
  await expect(page.locator('.start-home-main-actions .file .start-home-material')).toHaveText('\ue873');
  await page.locator('.start-home-demo').click();
  await expect(page.locator('.start-home-menu')).toHaveText('\ue241');
  await expect(page.locator('.start-home-flask')).toHaveText('\uea4b');
  await expect(page.locator('.start-home-flask')).toHaveCSS('font-family', /TRViS-Material/);
});
