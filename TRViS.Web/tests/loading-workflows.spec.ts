import { expect, test, type Page } from './test-fixtures';
import { QRCodeWriter, BarcodeFormat } from '@zxing/library';
import fs from 'node:fs';
import { gzipSync } from 'node:zlib';
const timetable = [{ Id: 'actual-group', Name: '実データのグループ', Works: [{ Id: 'actual-work', Name: '実データの仕業', Trains: [{ Id: 'actual-train', TrainNumber: '700A', TimetableRows: [{ Id: '1', StationName: '実データ駅' }] }] }] }];
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('trvis-privacy-accepted', 'yes'); localStorage.setItem('trvis-privacy-version', '2026-12-crashlytics-v1'); });
});

test('empty means empty; menu is always visible after consent and has no glass circle', async ({ page }) => {
  let samples = 0; page.on('request', request => { if (request.url().endsWith('/sample_data.json')) samples++; });
  await page.goto('/');
  await expect(page.locator('.empty-state')).toContainText('時刻表が開かれていません');
  await expect(page.locator('.trvis-timetable')).toHaveCount(0);
  await page.goto('/start');
  const menu = page.getByRole('button', { name: 'メニュー', exact: true });
  await expect(menu).toBeVisible();
  await expect(menu).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(menu).toHaveCSS('border-radius', '0px');
  await expect(page.locator('.start-home-group-list button')).toHaveCount(0);
  await menu.click(); await expect(page.getByRole('link', { name: '設定', exact: true })).toBeVisible();
  expect(samples).toBe(0);
});

test('file button opens the browser picker directly and selected data survives SPA navigation', async ({ page }) => {
  await page.goto('/start');
  const chooser = page.waitForEvent('filechooser'); await page.getByRole('button', { name: 'ファイルを選択', exact: true }).click();
  await (await chooser).setFiles({ name: 'actual.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(timetable)) });
  await expect(page.locator('.select-file-dialog')).toHaveCount(0);
  await expect(page.locator('.start-home-source')).toContainText('actual.json');
  await expect(page.getByRole('button', { name: 'Work Groupを変更', exact: true })).toBeVisible(); await page.getByRole('button', { name: '開く', exact: true }).click();
  await expect(page.locator('.title-bar h1')).toHaveText('700A');
  await page.getByRole('button', { name: 'メニュー', exact: true }).click();
  await page.getByRole('link', { name: '設定', exact: true }).click();
  await page.getByRole('link', { name: 'メニュー', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Work Groupを変更', exact: true })).toContainText('実データのグループ');
  await page.getByRole('button', { name: 'メニュー', exact: true }).click();
  await page.getByRole('button', { name: '時刻表を閉じる', exact: true }).click();
  await page.goto('/'); await expect(page.locator('.empty-state')).toContainText('時刻表が開かれていません');
});

async function serverDialog(page: Page, url: string) {
  await page.goto('/start'); await page.locator('.start-home-main-actions .server').click();
  await page.getByRole('textbox', { name: 'URL', exact: true }).fill(url);
  page.on('dialog', dialog => void dialog.accept());
  await page.getByRole('button', { name: '読み込む', exact: true }).click();
}

test('HTTP server uses HEAD then GET and opens the fetched timetable, not sample data', async ({ page }) => {
  const methods: string[] = [];
  await page.route('**/actual-timetable.json', route => {
    methods.push(route.request().method());
    return route.fulfill({ headers: { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(JSON.stringify(timetable))) }, body: route.request().method() === 'HEAD' ? '' : JSON.stringify(timetable) });
  });
  await serverDialog(page, 'http://127.0.0.1:5173/actual-timetable.json');
  await expect(page.locator('.title-bar h1')).toHaveText('700A');
  expect(methods).toEqual(['HEAD', 'GET']);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('trvis-server-history') || '[]'))).toEqual(['http://127.0.0.1:5173/actual-timetable.json']);
  await page.goto('/start'); await page.getByRole('button', { name: 'メニュー', exact: true }).click();
  await page.getByRole('button', { name: '時刻表を閉じる', exact: true }).click();
  await page.locator('.start-home-main-actions .server').click();
  await expect(page.locator('.server-history-list')).toContainText('127.0.0.1:5173');
});

test('failed server load stays in the dialog and never substitutes demo data', async ({ page }) => {
  await page.route('**/not-a-timetable.json', route => route.fulfill({ status: 403, body: '' }));
  await serverDialog(page, 'http://127.0.0.1:5173/not-a-timetable.json');
  await expect(page.getByRole('alert')).toContainText('403');
  await expect(page.locator('.connect-server-dialog')).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('trvis-active-timetable'))).toBeNull();
  await page.getByRole('button', { name: '閉じる', exact: true }).click();
  await page.goto('/'); await expect(page.locator('.trvis-timetable')).toHaveCount(0);
});

test('turning history off loads data without saving the destination', async ({ page }) => {
  await page.route('**/one-time.json', route => route.fulfill({ contentType: 'application/json', body: route.request().method() === 'HEAD' ? '' : JSON.stringify(timetable) }));
  await page.goto('/start'); await page.locator('.start-home-main-actions .server').click();
  await page.getByRole('textbox', { name: 'URL', exact: true }).fill('http://127.0.0.1:5173/one-time.json');
  await page.getByRole('checkbox').uncheck();
  page.on('dialog', dialog => void dialog.accept());
  await page.getByRole('button', { name: '読み込む', exact: true }).click();
  await expect(page.locator('.title-bar h1')).toHaveText('700A');
  expect(await page.evaluate(() => localStorage.getItem('trvis-server-history'))).toBeNull();
});

test('closing the server dialog aborts an in-flight load', async ({ page }) => {
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/slow-timetable.json', async route => {
    if (route.request().method() === 'GET') await pending;
    await route.fulfill({ contentType: 'application/json', body: route.request().method() === 'HEAD' ? '' : JSON.stringify(timetable) }).catch(() => {});
  });
  const request = page.waitForRequest(request => request.url().endsWith('/slow-timetable.json') && request.method() === 'GET');
  await serverDialog(page, 'http://127.0.0.1:5173/slow-timetable.json'); await request;
  await page.getByRole('button', { name: '閉じる', exact: true }).click(); release();
  await expect(page.locator('.connect-server-dialog')).toHaveCount(0);
  await page.goto('/'); await expect(page.locator('.empty-state')).toContainText('時刻表が開かれていません');
});

test('TRViS gzip data links use the same loader and show WorkGroup selection', async ({ page }) => {
  await page.goto('/start'); await page.locator('.start-home-main-actions .server').click();
  const link = `trvis://app/open/json?ver=1.0&cmp=gzip&data=${gzipSync(Buffer.from(JSON.stringify(timetable))).toString('base64url')}`;
  await page.getByRole('textbox', { name: 'URL', exact: true }).fill(link);
  await page.getByRole('button', { name: '読み込む', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Work Groupを変更', exact: true })).toContainText('実データのグループ');
});

test('WebSocket loading receives the actual server timetable before opening it', async ({ page }) => {
  const messages: string[] = [];
  let connections = 0;
  await page.routeWebSocket('ws://127.0.0.1:5173/real-delivery', socket => {
    connections++;
    socket.onMessage(message => {
      messages.push(String(message));
      if (String(message).includes('RequestDiagramInfo')) socket.send(JSON.stringify({ MessageType: 'Timetable', Data: timetable }));
    });
  });
  await serverDialog(page, 'ws://127.0.0.1:5173/real-delivery');
  await expect(page.locator('.title-bar h1')).toHaveText('700A');
  expect(messages.some(message => message.includes('RequestServerInfo'))).toBe(true);
  expect(connections).toBe(1);
});

function qr(value: string): number[][] {
  const matrix = new QRCodeWriter().encode(value, BarcodeFormat.QR_CODE, 400, 400, new Map());
  return Array.from({ length: matrix.getHeight() }, (_, y) => Array.from({ length: matrix.getWidth() }, (_, x) => matrix.get(x, y) ? 1 : 0));
}

test('camera scanner ignores ordinary URLs, accepts a TRViS QR, and releases the camera', async ({ page }) => {
  const link = `trvis://app/open/json?ver=1.0&data=${Buffer.from(JSON.stringify(timetable)).toString('base64url')}`;
  await page.addInitScript(matrices => {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 400;
    const streams: MediaStream[] = []; let index = 0;
    const draw = (next: number) => {
      index = next; const context = canvas.getContext('2d')!; const image = context.createImageData(400, 400);
      for (let y = 0; y < 400; y++) for (let x = 0; x < 400; x++) { const at = (y * 400 + x) * 4, color = matrices[index][y][x] ? 0 : 255; image.data[at] = image.data[at + 1] = image.data[at + 2] = color; image.data[at + 3] = 255; }
      context.putImageData(image, 0, 0);
    };
    draw(0); setInterval(() => draw(index), 100);
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => { const stream = canvas.captureStream(10); streams.push(stream); return stream; } } });
    Object.assign(window, { __qrTest: { draw, streams } });
  }, [qr('https://example.com/ordinary-qr'), qr(link)]);
  await page.goto('/start'); await page.getByRole('button', { name: 'スキャン', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'QRコードをスキャン' })).toBeVisible();
  await expect.poll(() => page.locator('video').evaluate(video => (video as HTMLVideoElement).readyState)).toBeGreaterThanOrEqual(2);
  await page.evaluate(() => new Promise<void>(resolve => { const video = document.querySelector('video')!; video.requestVideoFrameCallback(() => video.requestVideoFrameCallback(() => resolve())); }));
  await expect(page.getByRole('dialog', { name: 'QRコードをスキャン' })).toBeVisible();
  await expect(page.locator('.select-file-dialog')).toHaveCount(0);
  await page.evaluate(() => (window as unknown as { __qrTest: { draw: (index: number) => void } }).__qrTest.draw(1));
  await expect(page.locator('.scan-qr-dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Work Groupを変更', exact: true })).toContainText('実データのグループ');
  expect(await page.evaluate(() => (window as unknown as { __qrTest: { streams: MediaStream[] } }).__qrTest.streams.every(stream => stream.getTracks().every(track => track.readyState === 'ended')))).toBe(true);
});

test('PDF has no toolbar and supports two-finger pinch without zooming the AppBar', async ({ page }) => {
  await page.goto('/');
  const data = structuredClone(timetable);
  Object.assign(data[0].Works[0], { HasETrainTimetable: true, ETrainTimetableContentType: 3, ETrainTimetableContent: fs.readFileSync('tests/fixtures/timetable.pdf').toString('base64') });
  await page.locator('input[type=file]').setInputFiles({ name: 'pinch.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  await page.getByRole('button', { name: '電車時刻表', exact: true }).click();
  await expect(page.locator('.pdf-timetable')).toHaveAttribute('data-rendered', 'true');
  await expect(page.locator('.pdf-toolbar')).toHaveCount(0);
  // Read the completed canvas's layout width, excluding the temporary pinch
  // transform. A zoom rerender removes canvases while awaiting PDF.js pages.
  const renderedWidth = () => page.locator('.pdf-timetable').evaluate(root => {
    const canvas = root.querySelector<HTMLCanvasElement>('.pdf-pages canvas');
    return root.getAttribute('data-rendered') === 'true' && canvas ? parseFloat(canvas.style.width) : null;
  });
  const original = await page.locator('.pdf-pages canvas').first().evaluate(canvas => parseFloat((canvas as HTMLCanvasElement).style.width));
  const header = await page.locator('.horizontal-app-page header').boundingBox();
  const box = (await page.locator('.pdf-pages').boundingBox())!;
  const client = await page.context().newCDPSession(page);
  const point = (x: number, id: number) => ({ x, y: box.y + 100, id });
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(box.x + 200, 1), point(box.x + 240, 2)] });
  await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point(box.x + 160, 1), point(box.x + 280, 2)] });
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(async () => Number(await page.locator('.pdf-timetable').getAttribute('data-zoom'))).toBeGreaterThan(1);
  let enlargedWidth = 0;
  await expect.poll(async () => { enlargedWidth = await renderedWidth() ?? 0; return enlargedWidth; }).toBeGreaterThan(original);
  const enlarged = Number(await page.locator('.pdf-timetable').getAttribute('data-zoom'));
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(box.x + 160, 1), point(box.x + 280, 2)] });
  await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point(box.x + 200, 1), point(box.x + 240, 2)] });
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(async () => Number(await page.locator('.pdf-timetable').getAttribute('data-zoom'))).toBeLessThan(enlarged);
  await expect.poll(async () => await renderedWidth() ?? Infinity).toBeLessThan(enlargedWidth);
  expect(await page.locator('.horizontal-app-page header').boundingBox()).toEqual(header);
  await client.detach();
});

test('URL timetable uses a sandboxed iframe that cannot touch or navigate its parent', async ({ page }) => {
  await page.route('**/untrusted-viewer.html', route => route.fulfill({ contentType: 'text/html', body: `<body>External timetable<script>try{parent.document.body.dataset.compromised='yes';document.body.dataset.parent='accessible'}catch{document.body.dataset.parent='blocked'};try{top.location.href='/escape'}catch{}</script></body>` }));
  await page.goto('/');
  const data = structuredClone(timetable);
  Object.assign(data[0].Works[0], { HasETrainTimetable: true, ETrainTimetableContentType: 1, ETrainTimetableContent: Buffer.from('http://127.0.0.1:5173/untrusted-viewer.html').toString('base64') });
  await page.locator('input[type=file]').setInputFiles({ name: 'url.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  await page.getByRole('button', { name: '電車時刻表', exact: true }).click();
  const iframe = page.locator('.horizontal-app-page iframe');
  await expect(iframe).toHaveAttribute('sandbox', 'allow-scripts');
  await expect(iframe).toHaveAttribute('referrerpolicy', 'no-referrer');
  await expect(page.frameLocator('.horizontal-app-page iframe').locator('body')).toHaveAttribute('data-parent', 'blocked');
  expect(await page.locator('body').getAttribute('data-compromised')).toBeNull();
  await expect(page).toHaveURL('http://127.0.0.1:5173/');
});
