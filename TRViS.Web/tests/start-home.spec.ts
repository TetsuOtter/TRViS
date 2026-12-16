import { expect, test } from './test-fixtures';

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
  await expect(page.locator('.connect-server-heading button').locator('svg[data-icon="close"]')).toHaveCount(1);
  await expect(page.locator('.connect-server-submit')).toBeVisible();
  await page.locator('.connect-server-heading button').click();
  const chooser = page.waitForEvent('filechooser');
  await page.locator('.start-home-main-actions .file').click();
  await (await chooser).setFiles([]);
  await expect(page.locator('.select-file-dialog')).toHaveCount(0);
});

test('third-party licenses list shipped npm packages and fonts', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto('/start');
  await page.getByRole('button', { name: 'サードパーティライセンス' }).click();
  await expect(page.locator('.third-party-list button').filter({ hasText: 'pdfjs-dist' })).toBeVisible();
  const names = await page.locator('.third-party-list button span').allTextContents();
  expect(names).toEqual(expect.arrayContaining(['@material-design-icons/svg', 'Noto Sans JP', 'pdfjs-dist', 'react', 'react-dom', 'scheduler', 'firebase', '@firebase/analytics']));
  await page.locator('.third-party-list button').filter({ hasText: 'react-dom' }).click();
  await expect(page.locator('.third-party-detail pre')).toContainText('MIT License');
  await page.locator('.third-party-list button').filter({ hasText: 'Noto Sans JP' }).click();
  await expect(page.locator('.third-party-detail pre')).toContainText('SIL OPEN FONT LICENSE');
});

test('mobile portrait start actions wrap inside the iOS button layout', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.addInitScript(() => { localStorage.setItem('trvis-privacy-accepted', 'yes'); localStorage.setItem('trvis-privacy-version', '2026-12-crashlytics-v1'); });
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

test('start and home use the MAUI Material Icons as SVG', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.addInitScript(() => { localStorage.setItem('trvis-privacy-accepted', 'yes'); localStorage.setItem('trvis-privacy-version', '2026-12-crashlytics-v1'); });
  await page.goto('/start');
  await expect(page.locator('.start-home-main-actions .server .start-home-material').locator('svg[data-icon="server"]')).toHaveCount(1);
  await expect(page.locator('.start-home-main-actions .scan .start-home-material').locator('svg[data-icon="scan"]')).toHaveCount(1);
  await expect(page.locator('.start-home-main-actions .file .start-home-material').locator('svg[data-icon="file"]')).toHaveCount(1);
  await page.locator('.start-home-demo').click();
  await expect(page.locator('.start-home-settings').locator('svg[data-icon="settings"]')).toHaveCount(1);
  await expect(page.locator('.start-home-flask').locator('svg[data-icon="demo"]')).toHaveCount(1);
  });
