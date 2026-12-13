import { expect, test, seedTimetable } from './test-fixtures';
import { PNG } from 'pngjs';

test.beforeEach(async ({ page }) => {
  await seedTimetable(page);
  await page.addInitScript(() => { localStorage.setItem('trvis-privacy-accepted', 'yes'); localStorage.setItem('trvis-privacy-version', '2026-12-crashlytics-v1'); });
  await page.goto('/');
  await expect(page.locator('.title-bar h1')).toHaveText('試単9091');
});

test('sample selection and renderer tabs', async ({ page }) => {
  await expect(page.locator('.trvis-timetable tbody tr[data-row-id]')).toHaveCount(18);
  await page.getByRole('tab', { name: '簡易ハコ' }).click();
  await expect(page.locator('.trvis-hako')).toBeVisible();
  await expect(page.locator('.hako-train-button:visible').first()).toBeVisible();
  await page.getByRole('tab', { name: '時刻表' }).click();
  await page.getByRole('button', { name: 'メニュー', exact: true }).click();
  await page.locator('.train-option').nth(1).click();
  await expect(page.locator('.title-bar h1')).not.toHaveText('試単9091');
});

test('info rows start after drive time and span six timetable columns', async ({ page }) => {
  await page.setViewportSize({ width: 744, height: 1133 });
  const info = page.locator('.trvis-timetable tr[data-row-id="7"]');
  await expect(info).toHaveClass(/info/);
  await expect(info.locator('th.info-text')).toHaveAttribute('colspan', '6');
  await expect(info.locator('td')).toHaveCount(2);
  await expect(info.locator('th.info-text')).toContainText('交  直  切  換');
  const edges = await info.evaluate(row => ({ driveRight: row.querySelector('td')!.getBoundingClientRect().right, infoLeft: row.querySelector('th')!.getBoundingClientRect().left }));
  expect(edges.infoLeft).toBe(edges.driveRight);
});

test('remarks header geometry is identical in both tabs and themes', async ({ page }) => {
  await page.setViewportSize({ width: 744, height: 1133 });
  const geometry = () => page.locator('.trvis-with-remarks').evaluate(remarks => {
    const measure = (selector: string) => {
      const element = remarks.querySelector(selector)!;
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height, font: style.fontFamily, size: style.fontSize, letterSpacing: style.letterSpacing };
    };
    return { heading: measure('.remarks-heading strong'), button: measure('.remarks-heading button'), content: measure('.remarks-content') };
  });
  const measurements = [];
  for (const theme of ['light', 'dark']) {
    await page.getByRole('tab', { name: '時刻表' }).click();
    await page.getByRole('button', { name: '注意事項を開く' }).click();
    measurements.push(await geometry());
    await page.getByRole('tab', { name: '簡易ハコ' }).click();
    await page.getByRole('button', { name: '注意事項を開く' }).click();
    measurements.push(await geometry());
    if (theme === 'light') await page.getByRole('button', { name: '外観を切り替える' }).click();
  }
  for (const measurement of measurements.slice(1)) expect(measurement).toEqual(measurements[0]);
});

test('BBCode bold italic text keeps the remarks body size in both tabs', async ({ page }) => {
  await page.setViewportSize({ width: 744, height: 1133 });
  const sample = await page.evaluate(async () => (await fetch('/sample_data.json')).json());
  sample[0].Works[0].Trains[0].Remarks = sample[0].Works[0].Remarks;
  await page.locator('input[type=file]').setInputFiles({ name: 'bbcode-size.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(sample)) });
  for (const tab of ['簡易ハコ', '時刻表']) {
    await page.getByRole('tab', { name: tab }).click();
    await page.getByRole('button', { name: '注意事項を開く' }).click();
    const style = await page.locator('.trvis-with-remarks .remarks-content em').first().evaluate(element => {
      const computed = getComputedStyle(element);
      return { text: element.textContent, size: computed.fontSize, style: computed.fontStyle, weight: computed.fontWeight, synthesis: computed.fontSynthesis };
    });
    expect(style).toEqual({ text: 'Work', size: '15px', style: 'italic', weight: '700', synthesis: 'weight style' });
  }
});

test('BBCode emphasis keeps its host font size across timetable fields', async ({ page }) => {
  await page.setViewportSize({ width: 744, height: 1133 });
  const sample = await page.evaluate(async () => (await fetch('/sample_data.json')).json());
  const train = sample[0].Works[0].Trains[0];
  for (const field of ['TrainInfo', 'BeforeDeparture', 'BeginRemarks', 'Remarks']) train[field] = '[b][i]Probe[/i][/b]';
  for (const field of ['StationName', 'TrackName', 'Remarks']) train.TimetableRows[0][field] = '[b][i]Probe[/i][/b]';
  await page.locator('input[type=file]').setInputFiles({ name: 'bbcode-fields.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(sample)) });
  await page.getByRole('button', { name: '注意事項を開く' }).click();
  const emphasis = await page.locator('.trvis-viewer .trvis-rich-segment strong em').evaluateAll(elements => elements.map(element => {
    const segment = element.closest('.trvis-rich-segment')!;
    const actual = getComputedStyle(element);
    return { text: element.textContent, size: actual.fontSize, hostSize: getComputedStyle(segment).fontSize, style: actual.fontStyle, synthesis: actual.fontSynthesis };
  }));
  expect(emphasis.length).toBeGreaterThanOrEqual(7);
  for (const item of emphasis) {
    expect(item.text).toBe('Probe');
    expect(item.size).toBe(item.hostSize);
    expect(item.style).toBe('italic');
    expect(item.synthesis).toBe('weight style');
  }
});

test('mobile portrait AppBar and tabs keep their geometry across renderers and themes', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.evaluate(() => document.fonts.ready);
  const selectors = ['.app-header', '.tablet-title', '.app-header .theme-button', '.trvis-tabs', '.trvis-tabs button[data-renderer-id="hako"]', '.trvis-tabs button[data-renderer-id="vertical"]'];
  const geometry = () => page.evaluate(selectors => selectors.map(selector => {
    const element = document.querySelector(selector)!;
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height, size: style.fontSize };
  }), selectors);
  const lightTimetable = await geometry();
  await page.getByRole('tab', { name: '簡易ハコ' }).click();
  expect(await geometry()).toEqual(lightTimetable);
  await page.getByRole('button', { name: '外観を切り替える' }).click();
  expect(await geometry()).toEqual(lightTimetable);
  await page.getByRole('tab', { name: '時刻表' }).click();
  expect(await geometry()).toEqual(lightTimetable);
});

test('iPad AppBar clock and actions keep one layout in both themes', async ({ page }) => {
  await page.setViewportSize({ width: 744, height: 1133 });
  await page.goto('/?testClock=09%3A41%3A00');
  const clock = page.locator('.phone-clock');
  await expect(clock).toBeVisible();
  await expect(clock).toHaveText('09:41:00');
  const clockBox = await clock.boundingBox();
  const iconBox = await page.getByRole('button', { name: '背景アイコンを切り替える' }).boundingBox();
  const themeBox = await page.getByRole('button', { name: '外観を切り替える' }).boundingBox();
  await page.getByRole('button', { name: '外観を切り替える' }).click();
  await expect(clock).toBeVisible();
  expect(await clock.boundingBox()).toEqual(clockBox);
  expect(await page.getByRole('button', { name: '背景アイコンを切り替える' }).boundingBox()).toEqual(iconBox);
  expect(await page.getByRole('button', { name: '外観を切り替える' }).boundingBox()).toEqual(themeBox);
  await page.setViewportSize({ width: 393, height: 852 });
  await expect(clock).toBeHidden();
});

test('AppBar clock updates its seconds while running', async ({ page }) => {
  await page.clock.install();
  await page.setViewportSize({ width: 744, height: 1133 });
  const clock = page.locator('.phone-clock');
  await expect(clock).toBeVisible();
  const before = await clock.textContent();
  await page.clock.fastForward(2_000);
  await expect(clock).not.toHaveText(before!);
});

test('Hako arrival time clears the train number button', async ({ page }) => {
  await page.setViewportSize({ width: 744, height: 1133 });
  await page.getByRole('tab', { name: '簡易ハコ' }).click();
  const gaps = await page.locator('.hako-diagram-row').evaluateAll(rows => rows.flatMap(row => {
    const buttonBottom = row.querySelector('.hako-train-button')!.getBoundingClientRect().bottom;
    return [...row.querySelectorAll('.hako-boundary-times.above')].map(time =>
      time.children[1].getBoundingClientRect().top - buttonBottom);
  }));
  expect(gaps.length).toBeGreaterThan(0);
  for (const gap of gaps) expect(gap).toBeGreaterThanOrEqual(0);
});

test('Hako station labels fit the header and remarks preserve the watermark position', async ({ page }) => {
  await page.setViewportSize({ width: 744, height: 1133 });
  const sample = await page.evaluate(async () => (await fetch('/sample_data.json')).json());
  for (const train of sample[0].Works[0].Trains) for (const row of train.TimetableRows) {
    if (row.StationName === '駅１') row.StationName = '新大阪市';
  }
  await page.locator('input[type=file]').setInputFiles({ name: 'four-character-station.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(sample)) });
  await page.getByRole('tab', { name: '簡易ハコ' }).click();
  const slots = await page.locator('.hako-vertical-station').evaluateAll(elements => elements.map(element => ({
    count: element.children.length,
    positions: [...element.children].map(child => {
      const outer = element.getBoundingClientRect();
      const inner = child.getBoundingClientRect();
      return [inner.top - outer.top, inner.bottom - outer.top];
    }),
  })));
  expect(slots.some(slot => slot.count === 4)).toBe(true);
  for (const slot of slots) for (const [top, bottom] of slot.positions) {
    expect(top).toBeGreaterThanOrEqual(0);
    expect(bottom).toBeLessThanOrEqual(100);
  }
  const watermark = page.locator('.hako-watermark');
  const before = await watermark.boundingBox();
  await page.getByRole('button', { name: '注意事項を開く' }).click();
  expect(await watermark.boundingBox()).toEqual(before);
  await expect(page.locator('.hako-notes .remarks-content strong em')).toContainText('Work');
  await expect(page.locator('.hako-notes .trvis-rich-color').first()).toHaveCSS('color', 'rgb(255, 0, 0)');
});

test('MAUI rich text handles named colors, theme colors and BBCode tags', async ({ page }) => {
  await page.setViewportSize({ width: 744, height: 1133 });
  await expect(page.locator('.trvis-native-preface .trvis-rich-color').first()).toHaveCSS('color', 'rgb(255, 0, 0)');
  await expect(page.locator('.track-name .trvis-rich-color').first()).toHaveCSS('color', 'rgb(0, 255, 255)');
  const sample = await page.evaluate(async () => (await fetch('/sample_data.json')).json());
  sample[0].Works[0].Remarks = '[b]太字[b=false]通常[/b][/b] [i]斜体[/i] [u]下線[u=false]解除[/u][/u] [s]取消[/s] [font="Hiragino Sans"]書体[/font] [color=red light=blue dark=aqua]切替[/color] [color=blue]ライトのみ[/color] [color dark=yellow]ダークのみ[/color] [unknown]本文[/unknown]';
  sample[0].Works[0].Remarks += String.raw` [b][i]交差[/b]斜体のみ[/i] \[b\]文字 [b]閉じなし`;
  await page.locator('input[type=file]').setInputFiles({ name: 'rich-text.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(sample)) });
  await page.getByRole('tab', { name: '簡易ハコ' }).click();
  await page.getByRole('button', { name: '注意事項を開く' }).click();
  const content = page.locator('.hako-notes .remarks-content');
  await expect(content).not.toContainText('[unknown]');
  await expect(content.locator('span', { hasText: '通常' }).last()).toHaveCSS('font-weight', '400');
  await expect(content.locator('span', { hasText: '解除' }).last()).toHaveCSS('text-decoration-line', 'none');
  await expect(content.locator('span', { hasText: '取消' }).last()).toHaveCSS('text-decoration-line', 'line-through');
  await expect(content.locator('span', { hasText: '書体' }).last()).toHaveCSS('font-family', /Hiragino Sans/);
  await expect(content.locator('strong', { hasText: '交差' })).toHaveCSS('font-weight', '700');
  await expect(content.locator('em', { hasText: '斜体のみ' }).last()).toHaveCSS('font-style', 'italic');
  await expect(content).toContainText('[b]文字');
  await expect(content.locator('strong', { hasText: '閉じなし' })).toBeVisible();
  await expect(content.locator('.trvis-rich-color', { hasText: '切替' })).toHaveCSS('color', 'rgb(0, 0, 255)');
  await expect(content.locator('.trvis-rich-color', { hasText: 'ダークのみ' })).toHaveCSS('color', 'rgb(51, 51, 51)');
  await page.getByRole('button', { name: '外観を切り替える' }).click();
  await expect(content.locator('.trvis-rich-color', { hasText: '切替' })).toHaveCSS('color', 'rgb(0, 255, 255)');
  await expect(content.locator('.trvis-rich-color', { hasText: 'ライトのみ' })).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(content.locator('.trvis-rich-color', { hasText: 'ダークのみ' })).toHaveCSS('color', 'rgb(255, 255, 0)');
});

test('light and dark share timetable geometry and affect date typography', async ({ page }) => {
  await page.setViewportSize({ width: 744, height: 1133 });
  const selectors = ['.trvis-native-controls', '.native-operation-switch', '.trvis-train-meta', '.trvis-table-scroll', '.trvis-timetable thead', '.trvis-native-notes'];
  const bounds = async () => Promise.all(selectors.map(selector => page.locator(selector).boundingBox()));
  const light = await bounds();
  const lightDate = await page.locator('.trvis-affect-date').evaluate(element => getComputedStyle(element).fontFamily);
  await expect(page.locator('.native-operation-switch button').first()).toHaveCSS('background-color', 'rgb(221, 221, 221)');
  await page.getByRole('button', { name: '外観を切り替える' }).click();
  expect(await bounds()).toEqual(light);
  await expect(page.locator('.native-operation-switch button').first()).toHaveCSS('background-color', 'rgb(153, 153, 153)');
  await page.getByRole('tab', { name: '簡易ハコ' }).click();
  await expect(page.locator('.hako-date .trvis-affect-date')).toHaveCSS('font-family', lightDate);
});

test('track labels shrink by longest line and four-character station names remain visible', async ({ page }) => {
  await page.setViewportSize({ width: 744, height: 1133 });
  const labels = await page.locator('.trvis-timetable .track-name').evaluateAll(elements => elements.map(element => ({
    text: element.textContent?.trim(),
    size: Number.parseFloat(getComputedStyle(element).fontSize),
  })));
  expect(labels.find(label => label.text === '3文字')?.size).toBe(20);
  expect(labels.find(label => label.text === '四文字版')?.size).toBe(15);
  const station = page.locator('.station-name', { hasText: 'さ' }).first();
  const fits = await station.evaluate(element => element.scrollWidth <= element.clientWidth);
  expect(fits).toBe(true);
});

test('two-line track labels fit inside their timetable row', async ({ page }) => {
  await page.setViewportSize({ width: 744, height: 1133 });
  const label = page.locator('.track-name.multiline', { hasText: '着２' });
  await expect(label).toContainText('発３');
  const layout = await label.evaluate(element => {
    const row = element.closest('tr')!;
    return {
      rowHeight: row.getBoundingClientRect().height,
      lineHeight: Number.parseFloat(getComputedStyle(element).lineHeight),
    };
  });
  expect(layout.rowHeight).toBeLessThanOrEqual(66);
  expect(layout.lineHeight).toBeGreaterThan(35);
});

test('horizontal timetable uses the MAUI back and theme icons', async ({ page }) => {
  await page.setViewportSize({ width: 852, height: 393 });
  await page.goto('/?seedHorizontal=1');
  await page.getByRole('button', { name: '電車時刻表' }).click();
  await expect(page.locator('.horizontal-app-page')).toBeVisible();
  await expect(page.getByRole('button', { name: '戻る' })).toHaveText('\ue5c4');
  await expect(page.getByRole('button', { name: '外観を切り替える' })).toHaveText('\ue51c');
  await page.getByRole('button', { name: '外観を切り替える' }).click();
  await expect(page.getByRole('button', { name: '外観を切り替える' })).toHaveText('\ue518');
});

test('notification can expand and be acknowledged', async ({ page }) => {
  await page.setViewportSize({ width: 852, height: 393 });
  await page.goto('/?seedNotification=1');
  await expect(page.locator('.notification-banner')).toBeVisible();
  await expect(page.locator('.title-bar h1')).toHaveText('文字9094');
  await page.locator('.notification-banner strong').click();
  await expect(page.getByRole('dialog', { name: 'VRT Notice' })).toBeVisible();
  await page.locator('.notice-popup-ack').click();
  await expect(page.locator('.notification-banner')).toHaveCount(0);
});

test('receives and acknowledges a notification over WebSocket', async ({ page }) => {
  let acknowledged = '';
  await page.routeWebSocket('ws://127.0.0.1:8765/notices', ws => {
    ws.onMessage(message => {
      const data = JSON.parse(String(message));
      if (data.MessageType === 'RequestServerInfo') ws.send(JSON.stringify({ MessageType: 'Notification', Id: 'n-1', Title: 'Service notice', Body: 'Speed restriction', OrderNumber: '42', Priority: 1 }));
      if (data.MessageType === 'AcknowledgeNotification') acknowledged = data.Id;
    });
  });
  await page.getByRole('button', { name: 'メニュー', exact: true }).click();
  await page.getByLabel('同期サーバー').fill('ws://127.0.0.1:8765/notices');
  await page.getByRole('button', { name: '接続' }).click();
  await expect(page.locator('.notification-banner')).toContainText('Service notice');
  await page.locator('.notification-banner button').click();
  await expect(page.locator('.notification-banner')).toHaveCount(0);
  await expect.poll(() => acknowledged).toBe('n-1');
});

test('notification body renders BBCode with theme colors', async ({ page }) => {
  await page.routeWebSocket('ws://127.0.0.1:8765/rich-notice', ws => {
    ws.onMessage(message => {
      if (JSON.parse(String(message)).MessageType === 'RequestServerInfo') {
        ws.send(JSON.stringify({ MessageType: 'Notification', Id: 'rich', Title: 'Rich notice', Body: '[b]速度[/b] [color=red dark=aqua]制限[/color]\n徐行', OrderNumber: '43', Priority: 1 }));
      }
    });
  });
  await page.getByRole('button', { name: 'メニュー', exact: true }).click();
  await page.getByLabel('同期サーバー').fill('ws://127.0.0.1:8765/rich-notice');
  await page.getByRole('button', { name: '接続' }).click();
  await page.locator('.notification-banner strong').click();
  const body = page.locator('.notice-message p');
  await expect(body.locator('strong')).toHaveText('速度');
  await expect(body).toHaveCSS('white-space', 'pre-line');
  await expect(body).toContainText('徐行');
  await expect(body.locator('.trvis-rich-color')).toHaveCSS('color', 'rgb(255, 0, 0)');
  await page.locator('html').evaluate(element => { element.dataset.theme = 'dark'; });
  await expect(body.locator('.trvis-rich-color')).toHaveCSS('color', 'rgb(0, 255, 255)');
});

test('imports a local JSON file', async ({ page }) => {
  await page.locator('input[type=file]').setInputFiles({
    name: 'custom.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify([{ Id: 'g', Name: '試験グループ', Works: [{ Id: 'w', Name: '試験仕業', Trains: [{ Id: 't', TrainNumber: '123M', TimetableRows: [{ Id: 'r', StationName: '試験駅', Departure: '12:00:00' }] }] }] }])),
  });
  await expect(page.locator('.title-bar h1')).toHaveText('123M');
  await expect(page.locator('.trvis-timetable tbody').first()).toContainText(/試\s*験\s*駅/);
});

test('polls HTTP sync and highlights the position', async ({ page }) => {
  await page.route('**/sync?*', route => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ Location_m: 1, CanStart: true }) }));
  await page.getByRole('button', { name: 'メニュー', exact: true }).click();
  await page.getByLabel('同期サーバー').fill('http://127.0.0.1:5173/sync');
  await page.getByRole('button', { name: '接続' }).click();
  await expect(page.locator('.connection-status')).toContainText('接続中');
  await expect(page.locator('.current-station')).toContainText('駅１');
  await expect(page.locator('[data-row-id="1"]')).toHaveClass(/current/);
});

test('receives WebSocket timetable and selection', async ({ page }) => {
  await page.routeWebSocket('ws://127.0.0.1:8765/sync', ws => {
    ws.onMessage(message => {
      const data = JSON.parse(String(message));
      if (data.MessageType === 'RequestServerInfo') {
        ws.send(JSON.stringify({ MessageType: 'Timetable', Data: [{ Id: 'new-g', Name: '通信グループ', Works: [{ Id: 'new-w', Name: '通信仕業', Trains: [{ Id: 'new-t', TrainNumber: '777M', TimetableRows: [{ Id: 'new-r', StationName: '通信駅', Latitude_deg: 35.65, Longitude_deg: 139.75 }] }] }] }] }));
        ws.send(JSON.stringify({ MessageType: 'SelectTrain', WorkGroupId: 'new-g', WorkId: 'new-w', TrainId: 'new-t' }));
        ws.send(JSON.stringify({ MessageType: 'SyncedData', Location_m: null, Latitude_deg: 35.65, Longitude_deg: 139.75 }));
      }
    });
  });
  await page.getByRole('button', { name: 'メニュー', exact: true }).click();
  await page.getByLabel('同期サーバー').fill('ws://127.0.0.1:8765/sync');
  await page.getByRole('button', { name: '接続' }).click();
  await expect(page.locator('.title-bar h1')).toHaveText('777M');
  await expect(page.locator('.trvis-timetable tbody').first()).toContainText(/通\s*信\s*駅/);
  await expect(page.locator('.current-station')).toContainText('通信駅');
});

test('uses browser GPS only after user action', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 35.650, longitude: 139.750 });
  await expect(page.locator('.current-station')).toHaveCount(0);
  await page.getByRole('button', { name: 'メニュー', exact: true }).click();
  await page.getByRole('button', { name: 'GPS開始' }).click();
  await expect(page.locator('.current-station')).toContainText('駅１');
  await expect(page.locator('[data-row-id="1"]')).toHaveClass(/current/);
  await page.getByRole('button', { name: 'GPS停止' }).click();
  await expect(page.locator('.current-station')).toHaveCount(0);
});

test('iPad menu keeps data and connection controls accessible', async ({ page }) => {
  await page.setViewportSize({ width: 744, height: 1133 });
  await page.getByRole('button', { name: 'メニュー' }).click();
  await expect(page.getByLabel('同期サーバー')).toBeVisible();
  await expect(page.getByLabel('仕業グループ')).toBeVisible();
  await page.getByRole('button', { name: 'メニュー' }).click();
  await expect(page.getByLabel('同期サーバー')).toBeHidden();
  await expect(page.locator('.trvis-timetable tbody tr[data-row-id]')).toHaveCount(18);
});

test('iPad operation controls keep running and GPS as separate states', async ({ page, context }) => {
  await page.setViewportSize({ width: 744, height: 1133 });
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 35.650, longitude: 139.750 });
  const controls = page.locator('.trvis-native-controls');
  await expect(controls.getByRole('button', { name: 'ON' })).toBeDisabled();
  await controls.getByRole('button', { name: '運行開始' }).click();
  await expect(controls.getByRole('button', { name: 'ON' })).toBeEnabled();
  await expect(page.locator('.current-station')).toHaveCount(0);
  await controls.getByRole('button', { name: 'ON' }).click();
  await expect(page.locator('.current-station')).toContainText('駅１');
  await controls.getByRole('button', { name: '運行終了' }).click();
  await expect(page.locator('.current-station')).toHaveCount(0);
  await expect(controls.getByRole('button', { name: 'ON' })).toBeDisabled();
});

test('disabled iPad GPS switch keeps MAUI selected and unselected colors', async ({ page }) => {
  await page.setViewportSize({ width: 744, height: 1133 });
  const colors = () => page.locator('.native-operation-switch').evaluate(switchElement => {
    const on = switchElement.querySelector('button:first-child')!;
    const off = switchElement.querySelector('button:last-child')!;
    return {
      base: getComputedStyle(switchElement).backgroundColor,
      onBase: getComputedStyle(on).backgroundColor,
      onText: getComputedStyle(on).color,
      offBase: getComputedStyle(off, '::before').backgroundColor,
      offText: getComputedStyle(off).color,
      onLabelScale: getComputedStyle(on.querySelector('.native-location-on-group')!).transform,
      offLabelScale: getComputedStyle(off.querySelector('.native-location-off-label')!).transform,
    };
  });
  expect(await colors()).toEqual({ base: 'rgb(0, 68, 0)', onBase: 'rgb(221, 221, 221)', onText: 'rgb(0, 0, 0)', offBase: 'rgb(0, 68, 0)', offText: 'rgb(255, 255, 255)', onLabelScale: 'matrix(0.9, 0, 0, 1, 0, 0)', offLabelScale: 'matrix(0.9, 0, 0, 1, 0, -1)' });
  await page.getByRole('button', { name: '外観を切り替える' }).click();
  expect(await colors()).toEqual({ base: 'rgb(0, 51, 0)', onBase: 'rgb(153, 153, 153)', onText: 'rgb(0, 0, 0)', offBase: 'rgb(0, 51, 0)', offText: 'rgb(221, 221, 221)', onLabelScale: 'matrix(0.9, 0, 0, 1, 0, 0)', offLabelScale: 'matrix(0.9, 0, 0, 1, 0, -1)' });
});

test('iPad header OpenCloseButton keeps the MAUI frame across themes', async ({ page }) => {
  await page.setViewportSize({ width: 744, height: 1133 });
  const button = page.locator('.trvis-native-controls > .native-open-toggle');
  for (const theme of ['light', 'dark']) {
    expect(await button.boundingBox()).toEqual({ x: 694, y: 156, width: 40, height: 40 });
    await expect(button).toHaveCSS('border-radius', '4px');
    if (theme === 'light') await page.getByRole('button', { name: '外観を切り替える' }).click();
  }
});

test('iPad timetable header and time cells keep MAUI alignment', async ({ page }) => {
  await page.setViewportSize({ width: 744, height: 1133 });
  await page.getByRole('button', { name: '列車情報を開く' }).click();
  const geometry = await page.evaluate(() => {
    const header = document.querySelector('.trvis-timetable thead')!;
    const arrivalHeading = header.querySelector('th.arrival')!;
    const badge = arrivalHeading.querySelector('.arrival-badge')!;
    const firstArrival = document.querySelector('.trvis-timetable tbody tr:first-child td.arrival')!;
    const main = firstArrival.querySelector('.native-time-main')!.getBoundingClientRect();
    const seconds = firstArrival.querySelector('.native-time-seconds')!.getBoundingClientRect();
    const bracketCell = document.querySelector('.trvis-timetable tbody tr:nth-child(3) td.arrival')!;
    const bracket = bracketCell.querySelector('.native-bracket.open')!.getBoundingClientRect();
    const cell = bracketCell.getBoundingClientRect();
    return {
      grayHeader: getComputedStyle(header).backgroundColor,
      squareCell: getComputedStyle(arrivalHeading).borderRadius,
      greenBadge: getComputedStyle(badge).backgroundColor,
      secondsBottomGap: main.bottom - seconds.bottom,
      bracketCenterGap: Math.abs((bracket.top + bracket.bottom) / 2 - (cell.top + cell.bottom) / 2),
    };
  });
  expect(geometry.grayHeader).toBe('rgb(221, 221, 221)');
  expect(geometry.squareCell).toBe('0px');
  expect(geometry.greenBadge).toBe('rgb(17, 85, 17)');
  expect(geometry.secondsBottomGap).toBeGreaterThanOrEqual(0);
  expect(geometry.secondsBottomGap).toBeLessThanOrEqual(4);
  expect(geometry.bracketCenterGap).toBeLessThanOrEqual(1);
});

test('iPad remarks toggle is square and uses the MAUI icon directions', async ({ page }) => {
  await page.setViewportSize({ width: 744, height: 1133 });
  const toggle = page.getByRole('button', { name: '注意事項を開く' });
  await toggle.click();
  const bounds = await page.getByRole('button', { name: '注意事項を閉じる' }).boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds!.width).toBe(40);
  expect(bounds!.height).toBe(40);
  await expect(page.getByRole('button', { name: '注意事項を閉じる' })).toHaveText('\ue5cf');
  await page.getByRole('button', { name: '注意事項を閉じる' }).click();
  await expect(page.getByRole('button', { name: '注意事項を開く' })).toHaveText('\ue5ce');
});

test('iPad AppBar uses MAUI controls and toggles theme and watermark', async ({ page }) => {
  await page.setViewportSize({ width: 744, height: 1133 });
  await expect(page.getByRole('button', { name: 'メニュー' })).toHaveText('\ue241');
  const icon = page.getByRole('button', { name: '背景アイコンを切り替える' });
  const theme = page.getByRole('button', { name: '外観を切り替える' });
  await expect(icon).toBeVisible();
  await expect(theme).toBeVisible();
  await theme.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await icon.click();
  await expect(page.locator('html')).toHaveAttribute('data-watermark', 'off');
  await icon.click();
  await expect(page.locator('html')).toHaveAttribute('data-watermark', 'on');
  await theme.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('iPad departure notes keep two lines inside the MAUI row', async ({ page }) => {
  const sample = await (await page.request.get('/sample_data.json')).json();
  sample[0].Works[0].Trains[0].BeforeDeparture = '転線\n10分';
  await page.locator('input[type=file]').setInputFiles({
    name: 'two-line.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(sample)),
  });
  await page.setViewportSize({ width: 744, height: 1133 });
  await page.getByRole('button', { name: '列車情報を開く' }).click();
  const text = page.locator('.before-departure-text');
  await expect(text).toHaveText('転線\n10分');
  const lines = await text.evaluate(element => {
    const range = document.createRange();
    range.selectNodeContents(element);
    return { positions: [...range.getClientRects()].map(rect => rect.y), height: element.getBoundingClientRect().height };
  });
  const linePositions = [...new Set(lines.positions)];
  expect(linePositions).toHaveLength(2);
  expect(linePositions[1]).toBeGreaterThan(linePositions[0]);
  expect(lines.height).toBeLessThanOrEqual(45);
  await expect(page.locator('.destination-label')).toHaveText('（終\u2002点行）');
});

test('iPad train details are centered and drive seconds keep a two-digit slot', async ({ page }) => {
  await page.setViewportSize({ width: 744, height: 1133 });
  await page.getByRole('button', { name: '列車情報を開く' }).click();
  const layout = await page.evaluate(() => {
    const valueRows = [...document.querySelectorAll('.trvis-train-meta>div>span')];
    const centers = valueRows.map(value => {
      const inner = value.querySelector('.train-value-text')?.getBoundingClientRect();
      const outer = value.getBoundingClientRect();
      return inner ? Math.abs((inner.top + inner.bottom - outer.top - outer.bottom) / 2) : 0;
    });
    const secondSlots = [...document.querySelectorAll('.native-drive-time small')].map(element => ({
      text: element.textContent?.trim() ?? '',
      width: element.getBoundingClientRect().width,
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
    }));
    return { centers, secondSlots };
  });
  expect(Math.max(...layout.centers)).toBeLessThanOrEqual(2);
  expect(layout.secondSlots.length).toBeGreaterThan(1);
  expect(Math.min(...layout.secondSlots.map(slot => slot.width))).toBeGreaterThanOrEqual(19);
  expect(layout.secondSlots.filter(slot => slot.text.length === 2).every(slot => slot.scrollWidth <= slot.clientWidth)).toBe(true);
});

test('iPad controls and marker follow MAUI sizes without extra value borders', async ({ page }) => {
  await page.setViewportSize({ width: 744, height: 1133 });
  await page.getByRole('button', { name: '列車情報を開く' }).click();
  const geometry = await page.evaluate(() => {
    const horizontalButton = document.querySelector('.trvis-native-controls>button')!.getBoundingClientRect();
    const marker = document.querySelector('.trvis-timetable tbody .marker')!.getBoundingClientRect();
    const innerValue = document.querySelector('.trvis-train-meta .train-value-text')!;
    return {
      horizontal: [horizontalButton.width, horizontalButton.height],
      marker: [marker.width, marker.height],
      innerBorder: getComputedStyle(innerValue).borderRightWidth,
    };
  });
  expect(geometry.horizontal[0]).toBe(172);
  expect(geometry.horizontal[1]).toBeGreaterThanOrEqual(52);
  expect(geometry.horizontal[1]).toBeLessThanOrEqual(53);
  expect(geometry.marker).toEqual([40, 40]);
  expect(geometry.innerBorder).toBe('0px');
});

test('iPad tab shadow stays behind the page header', async ({ page }) => {
  await page.setViewportSize({ width: 744, height: 1133 });
  const tab = await page.locator('.trvis-tabs button.active').boundingBox();
  expect(tab).not.toBeNull();
  const image = PNG.sync.read(await page.screenshot());
  const x = Math.floor(tab!.x + tab!.width / 2);
  for (const y of [Math.floor(tab!.y + tab!.height), Math.floor(tab!.y + tab!.height + 2)]) {
    const offset = (y * image.width + x) * 4;
    expect([...image.data.subarray(offset, offset + 3)]).toEqual([255, 255, 255]);
  }
});
