import { expect, test, seedTimetable, type Page } from './test-fixtures';
import fs from 'node:fs';

async function selectTrain(page: Page, number: string) {
  await page.getByRole('button', { name: 'QuickSwitch', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'QuickSwitch', exact: true });
  await dialog.getByRole('tab', { name: 'Search', exact: true }).click();
  await dialog.getByRole('textbox', { name: '列車番号' }).fill(number);
  await dialog.locator('.quick-switch-list button').first().click();
}

test.beforeEach(async ({ page }) => {
  await seedTimetable(page);
  await page.addInitScript(() => { localStorage.setItem('trvis-privacy-accepted', 'yes'); localStorage.setItem('trvis-privacy-version', '2026-12-crashlytics-v1'); });
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.goto('/');
  await expect(page.locator('.trvis-timetable tr[data-row-id]')).toHaveCount(18);
});

test('pass row keeps normal station color, red native arrow, and last-stop double line', async ({ page }) => {
  const row = page.locator('tr[data-row-id="16"]');
  await expect(row.locator('th')).toHaveCSS('color', 'rgb(17, 17, 17)');
  await expect(row.locator('.pass-time')).toHaveCSS('color', 'rgb(255, 0, 0)');
  await expect(row.getByRole('img', { name: '通過' }).locator('path')).toHaveAttribute('d', 'M9,0H19V14H25L14,28L3,14H9Z');
  await expect(page.locator('tr[data-row-id="18"] td.departure').getByRole('img', { name: '終着' })).toHaveCSS('border-top-width', '4px');
  await expect(page.locator('tr[data-row-id="18"] th small')).toHaveCount(0);
  await row.scrollIntoViewIfNeeded();
  await page.screenshot({ path: test.info().outputPath('pass-and-last-stop.png') });
});

test('marker mode selects colors and text, toggles a row, and preserves changes between trains', async ({ page }) => {
  await page.getByRole('button', { name: 'マーカー', exact: true }).click();
  const picker = page.getByRole('dialog', { name: 'マーカー設定' });
  await picker.getByRole('button', { name: '緑', exact: true }).click();
  await picker.getByRole('button', { name: '徐行', exact: true }).click();
  await page.screenshot({ path: test.info().outputPath('marker-picker.png') });
  await picker.getByRole('button', { name: '閉じる' }).click();
  const marker = page.locator('tr[data-row-id="5"] .marker');
  await marker.click();
  await expect(marker).toHaveText('徐行');
  await expect(marker).toHaveCSS('color', 'rgb(0, 0, 0)');
  await expect(marker).toHaveCSS('background-color', 'rgb(64, 240, 32)');
  await selectTrain(page, '9092');
  await expect(page.locator('tr[data-row-id="1"] .marker')).toHaveCSS('color', 'rgb(0, 0, 0)');
  await selectTrain(page, '9091');
  await expect(marker).toHaveText('徐行');
  await marker.click();
  await expect(marker).toHaveText('');
  await page.getByRole('button', { name: 'マーカー', exact: true }).click();
  await expect(marker).toHaveCount(0);
});

test('next-day slot and departure remarks work without a car count', async ({ page }) => {
  await selectTrain(page, '9092');
  await expect(page.locator('.begin-remarks')).toHaveText('(入換)\n(入換)');
  const begin = await page.locator('.begin-remarks').boundingBox();
  const destination = await page.locator('.destination-label').boundingBox();
  expect(begin!.x).toBeLessThan(destination!.x);
  await expect(page.locator('.next-day-indicator')).toHaveCount(0);
  await selectTrain(page, '9093');
  await expect(page.locator('.next-day-indicator')).toHaveText('(翌)');
  await expect(page.locator('.next-day-indicator')).toHaveCSS('grid-column-start', '1');
  await page.locator('.next-train-button').click();
  await expect(page.locator('.title-bar h1')).toHaveText('試単9092');
});

test('tail contains arrival information and extra rows, watermark stays in its viewport', async ({ page }) => {
  await expect(page.locator('.trvis-tail')).toContainText('(入区)');
  await expect(page.locator('.trvis-tail')).toContainText('着後');
  const scroll = page.locator('.trvis-scroll-content');
  const viewport = page.locator('.trvis-table-scroll');
  const before = await viewport.boundingBox();
  await scroll.evaluate(element => { element.scrollTop = element.scrollHeight; });
  await expect(page.locator('.after-arrive')).toBeInViewport();
  expect(await scroll.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
  expect(await viewport.evaluate(element => element.scrollTop)).toBe(0);
  expect(await viewport.boundingBox()).toEqual(before);
  await page.screenshot({ path: test.info().outputPath('timetable-tail.png') });
  expect(await page.locator('.trvis-tail tr').count()).toBeGreaterThanOrEqual(2);
});

test('date leaves a gap before operation controls and remarks opens a full content area', async ({ page }) => {
  const date = await page.locator('.trvis-affect-date').boundingBox();
  const button = await page.getByRole('button', { name: '運行開始' }).boundingBox();
  expect(button!.x - date!.x - date!.width).toBeGreaterThanOrEqual(8);
  const viewportBefore = await page.locator('.trvis-table-scroll').boundingBox();
  await page.getByRole('button', { name: '注意事項を開く' }).click();
  expect(await page.locator('.trvis-table-scroll').boundingBox()).toEqual(viewportBefore);
  const notes = await page.locator('.trvis-native-notes').boundingBox();
  expect(notes!.height).toBe(224);
  await expect(page.locator('.trvis-native-notes .remarks-content')).toBeVisible();
});

for (const size of [{ width: 852, height: 393 }, { width: 393, height: 852 }]) {
  test(`phone notes remain visible over expanded train details at ${size.width}px`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.getByRole('button', { name: '列車情報を開く' }).click();
    const content = page.locator('.trvis-vertical-content');
    expect(await content.evaluate(element => element.scrollHeight > element.clientHeight)).toBe(true);
    await page.getByRole('button', { name: '注意事項を開く' }).click();
    await expect(page.locator('.trvis-native-notes .remarks-content')).toBeInViewport();
    const box = (await page.locator('.trvis-native-notes').boundingBox())!;
    expect(box.y + box.height).toBe(size.height);
    expect(box.height).toBeGreaterThan(150);
    await content.evaluate(element => { element.scrollTop = element.scrollHeight; });
    expect(await content.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
    await page.screenshot({ path: test.info().outputPath('expanded-phone-notes.png') });
  });
}

test('attachment and operation controls fit together with spacing on iPad', async ({ page }) => {
  await page.setViewportSize({ width: 744, height: 1133 });
  await page.goto('/?seedHorizontal=1');
  const boxes = await page.locator('.trvis-native-controls').evaluate(controls => [...controls.children].map(child => {
    const rect = child.getBoundingClientRect();
    return { left: rect.left, right: rect.right };
  }));
  expect(boxes.every(box => box.left >= 0 && box.right <= 744)).toBe(true);
  for (let index = 1; index < boxes.length; index++) expect(boxes[index].left - boxes[index - 1].right).toBeGreaterThanOrEqual(6);
});

test('notification banner does not push the operation button over the GPS controls', async ({ page }) => {
  await page.setViewportSize({ width: 852, height: 393 });
  await page.goto('/?seedNotification=1');
  const start = (await page.locator('.native-start').boundingBox())!;
  const gps = (await page.locator('.native-operation-switch').boundingBox())!;
  expect(start.x + start.width).toBeLessThan(gps.x);
  await expect(page.locator('.native-start')).toHaveCSS('margin-left', '0px');
  const clock = (await page.locator('.phone-clock').boundingBox())!;
  const actions = (await page.locator('.header-actions').boundingBox())!;
  expect(clock.x + clock.width).toBeLessThanOrEqual(852);
  expect(actions.x + actions.width).toBeLessThanOrEqual(clock.x);
});

test('opening an attachment preserves edited markers when returning to the timetable', async ({ page }) => {
  await page.goto('/?seedHorizontal=1');
  await page.getByRole('button', { name: 'マーカー', exact: true }).click();
  await page.getByRole('dialog', { name: 'マーカー設定' }).getByRole('button', { name: '徐行', exact: true }).click();
  await page.getByRole('dialog', { name: 'マーカー設定' }).getByRole('button', { name: '閉じる' }).click();
  const marker = page.locator('tr[data-row-id="5"] .marker');
  await marker.click();
  await page.getByRole('button', { name: '電車時刻表' }).click();
  await page.getByRole('button', { name: '戻る', exact: true }).click();
  await expect(marker).toHaveText('徐行');
});

test('QuickSwitch selects groups and works, and numeric keypad finds a train', async ({ page }) => {
  await page.getByRole('button', { name: 'QuickSwitch', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'QuickSwitch', exact: true });
  await dialog.getByRole('button', { name: 'ハコタブ順序確認', exact: true }).click();
  await expect(dialog.getByRole('tab', { name: 'Work', exact: true })).toHaveAttribute('aria-selected', 'true');
  await dialog.locator('.quick-switch-list button').first().click();
  await expect(page.locator('.tablet-title')).not.toHaveText('Work1-1');
  await dialog.getByRole('tab', { name: 'Search' }).click();
  for (const digit of ['9','0','9','2']) await dialog.locator('.quick-switch-keypad').getByRole('button', { name: digit, exact: true }).click();
  await page.screenshot({ path: test.info().outputPath('quick-switch.png') });
  await dialog.locator('.quick-switch-list button').first().click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('.title-bar h1')).toHaveText('試単9092');
});

test('start page opens the selected WorkGroup and Work', async ({ page }) => {
  await page.evaluate(() => { localStorage.setItem('trvis-privacy-accepted', 'yes'); localStorage.setItem('trvis-privacy-version', '2026-12-crashlytics-v1'); });
  await page.evaluate(() => sessionStorage.removeItem('trvis-active-timetable'));
  await page.goto('/start');
  await page.getByRole('button', { name: 'デモデータで開始' }).click();
  await page.locator('.start-home-group-list button').filter({ hasText: 'ハコタブ順序確認' }).click();
  const selectedWork = page.locator('.start-home-work-list button').last();
  const name = await selectedWork.locator('span').textContent();
  await selectedWork.click();
  await expect(page.getByRole('button', { name: 'Workを変更', exact: true })).toContainText(name!);
  await page.screenshot({ path: test.info().outputPath('work-selection.png') });
  await page.getByRole('button', { name: '開く', exact: true }).click();
  await expect(page.locator('.tablet-title')).toHaveText(name!);
  await expect(page.locator('.eyebrow')).toContainText('ハコタブ順序確認');
});

test('file selected on the start page survives mounting without reverting to the sample', async ({ page }) => {
  await page.goto('/start');
  const data = [{ Id: 'custom-group', Name: '読み込んだグループ', Works: [{ Id: 'custom-work', Name: '読み込んだ仕業', Trains: [{ Id: 'custom-train', TrainNumber: '999M', TimetableRows: [{ Id: '1', StationName: '試験駅' }] }] }] }];
  await page.locator('input[type=file]').setInputFiles({ name: 'custom.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  await expect(page.getByRole('button', { name: 'Work Groupを変更', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '開く', exact: true }).click();
  await expect(page.locator('.title-bar h1')).toHaveText('999M');
  await expect(page.locator('.tablet-title')).toHaveText('読み込んだ仕業');
  await expect(page.locator('.station-name')).toContainText(/試\s*験\s*駅/);
});

test('PDF.js renders all PDF pages, zooms, and fills the area below AppBar in dark landscape', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const sample = await page.evaluate(async () => (await fetch('/sample_data.json')).json());
  Object.assign(sample[0].Works[0], { HasETrainTimetable: true, ETrainTimetableContentType: 3, ETrainTimetableContent: fs.readFileSync('tests/fixtures/timetable.pdf').toString('base64') });
  await page.locator('input[type=file]').setInputFiles({ name: 'pdf.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(sample)) });
  await page.setViewportSize({ width: 852, height: 393 });
  await page.getByRole('button', { name: '外観を切り替える' }).click();
  await page.getByRole('button', { name: '電車時刻表' }).click();
  await expect(page.locator('.pdf-timetable')).toHaveAttribute('data-rendered', 'true');
  await expect(page.locator('.pdf-pages canvas')).toHaveCount(2);
  expect(await page.locator('.pdf-pages canvas').first().evaluate((canvas: HTMLCanvasElement) => canvas.getContext('2d')!.getImageData(10, 10, 1, 1).data[1])).toBeGreaterThan(200);
  const originalWidth = (await page.locator('.pdf-pages canvas').first().boundingBox())!.width;
  await expect(page.locator('.pdf-toolbar')).toHaveCount(0);
  await page.locator('.pdf-pages').dispatchEvent('wheel', { ctrlKey: true, deltaY: -70, clientX: 400, clientY: 180 });
  await expect(page.locator('.pdf-timetable')).toHaveAttribute('data-rendered', 'true');
  await expect.poll(async () => (await page.locator('.pdf-pages canvas').first().boundingBox())?.width ?? 0).toBeGreaterThan(originalWidth);
  expect(await page.locator('.horizontal-app-page main').boundingBox()).toEqual({ x: 0, y: 50, width: 852, height: 343 });
  expect(errors).toEqual([]);
  await page.screenshot({ path: test.info().outputPath('pdf-timetable.png') });
});
