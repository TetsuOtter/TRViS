import fs from 'node:fs';
import path from 'node:path';
import { expect, test, mockCrashlytics, seedTimetable } from '../tests/test-fixtures';
import { PNG } from 'pngjs';

const root = path.resolve('..');
const webRoot = path.resolve('.');
const webVisual = process.env.TRVIS_VISUAL_TARGET === 'web';
const baselineRoot = webVisual
  ? path.join(webRoot, 'parity/web-baselines')
  : path.join(root, 'TRViS.UITests.Apple/Screenshots');
const screens: string[] = JSON.parse(fs.readFileSync(path.join(webRoot, 'parity/cases.json'), 'utf8'));
const devices = ['iphone', 'ipad-mini-a17'] as const;
const themes = ['light', 'dark'] as const;
const languages = ['ja', 'en'] as const;
const limit = webVisual ? 0.001 : 0.10;
const isWithinLimit = (fraction: number) => webVisual ? fraction < limit : fraction <= limit;
const timetableStates = [
  'dtac-timetable-shiken9091',
  'dtac-timetable-shiken9091-remarks',
  'dtac-timetable-shiken9091-open',
  'dtac-timetable',
] as const;
const hakoStates = ['dtac-hako', 'dtac-hako-shiken9091', 'dtac-hako-shiken9091-remarks'] as const;
type Device = typeof devices[number];
type MatrixEntry = { id: string; status: 'pass' | 'fail' | 'unimplemented' | 'expected-difference'; difference?: number; reason?: string; iosImage?: string; webImage?: string; diffImage?: string };

function maskLikeIos(data: PNG, device: Device): void {
  if (webVisual) return;
  const rectangles: [number, number, number, number][] = device === 'ipad-mini-a17'
    ? [[20, 15, 270, 35]]
    : data.width < data.height ? [[140, 40, 150, 100]] : [];
  rectangles.push([Math.floor(data.width / 2) - 350, data.height - 70, 700, 70]);
  for (const [left, top, width, height] of rectangles) {
    for (let y = Math.max(0, top); y < Math.min(data.height, top + height); y++) {
      for (let x = Math.max(0, left); x < Math.min(data.width, left + width); x++) {
        const i = (y * data.width + x) * 4;
        data.data[i] = data.data[i + 1] = data.data[i + 2] = 0;
        data.data[i + 3] = 255;
      }
    }
  }
}

/** Same 16-per-channel comparison rule as ScreenshotComparer.swift. */
function compare(actual: PNG, expected: PNG) {
  if (actual.width !== expected.width || actual.height !== expected.height) {
    return { fraction: 1, diff: null as PNG | null };
  }
  const diff = new PNG({ width: actual.width, height: actual.height });
  const total = actual.width * actual.height;
  let changed = 0;
  for (let pixel = 0; pixel < total; pixel++) {
    const i = pixel * 4;
    let delta = 0;
    for (let channel = 0; channel < 4; channel++) delta = Math.max(delta, Math.abs(actual.data[i + channel] - expected.data[i + channel]));
    if (delta > 16) {
      changed++;
      diff.data[i] = 255; diff.data[i + 1] = 0; diff.data[i + 2] = 0; diff.data[i + 3] = 255;
    } else {
      diff.data[i] = Math.floor(expected.data[i] / 3);
      diff.data[i + 1] = Math.floor(expected.data[i + 1] / 3);
      diff.data[i + 2] = Math.floor(expected.data[i + 2] / 3);
      diff.data[i + 3] = 255;
    }
  }
  return { fraction: changed / total, diff };
}

function fitToBaseline(actual: PNG, expected: PNG): PNG {
  if (actual.width === expected.width && actual.height === expected.height) return actual;
  // iPhone baselines may differ by one physical pixel from an integer CSS viewport.
  if (actual.width >= expected.width && actual.width <= expected.width + 1 && actual.height >= expected.height && actual.height <= expected.height + 1) {
    const cropped = new PNG({ width: expected.width, height: expected.height });
    PNG.bitblt(actual, cropped, 0, 0, expected.width, expected.height, 0, 0);
    return cropped;
  }
  return actual;
}

test('Visual Regression matrix has 160 baselines', () => {
  expect(screens).toHaveLength(20);
  if (!webVisual) {
    const swiftSource = fs.readFileSync(path.join(root, 'TRViS.UITests.Apple/Sources/iOS/ScreenshotRegressionTests.swift'), 'utf8');
    const iosScreens = [...new Set([...swiftSource.matchAll(/capture\(screen: "([^"]+)"/g)].map(match => match[1]))].sort();
    // Native selection uses platform Picker/ImageButton controls. Its dedicated
    // baseline is checked by XCUITest; the Web menu has its own Playwright snapshots.
    expect([...screens, 'timetable-menu'].sort(), 'Account for every native screenshot case').toEqual(iosScreens);
  }
  const missing: string[] = [];
  for (const device of devices) for (const theme of themes) for (const lang of languages) for (const screen of screens) {
    const file = path.join(baselineRoot, device, theme, lang, `${screen}.png`);
    if (!fs.existsSync(file)) missing.push(path.relative(baselineRoot, file));
  }
  expect(missing, `Missing ${webVisual ? 'Web' : 'iOS'} baselines:\n${missing.join('\n')}`).toEqual([]);
});

test('iPad timetable OpenCloseButton matches the iOS pixels in both themes', async ({ browser }) => {
  test.skip(webVisual, 'The Web matrix uses its own baselines.');
  for (const theme of themes) {
    const context = await browser.newContext({ viewport: { width: 744, height: 1133 }, deviceScaleFactor: 2, locale: 'ja-JP', colorScheme: theme });
    await mockCrashlytics(context);
    const page = await context.newPage();
    await seedTimetable(page, true);
    await page.addInitScript(value => { localStorage.setItem('trvis-theme', value); localStorage.setItem('trvis-privacy-accepted', 'yes'); localStorage.setItem('trvis-privacy-version', '2026-12-crashlytics-v1'); }, theme);
    await page.goto('/?testClock=09%3A41%3A00&seedHorizontal=1');
    await expect(page.locator('.trvis-timetable tbody tr[data-row-id]')).toHaveCount(18);
    const expected = PNG.sync.read(fs.readFileSync(path.join(baselineRoot, 'ipad-mini-a17', theme, 'ja', 'dtac-timetable-shiken9091.png')));
    const actual = PNG.sync.read(await page.screenshot());
    let changed = 0;
    for (let y = 295; y < 410; y++) for (let x = 1375; x < 1475; x++) {
      const index = (y * expected.width + x) * 4;
      let delta = 0;
      for (let channel = 0; channel < 4; channel++) delta = Math.max(delta, Math.abs(actual.data[index + channel] - expected.data[index + channel]));
      if (delta > 16) changed++;
    }
    expect(changed / 11_500, `${theme} OpenCloseButton pixel difference`).toBeLessThanOrEqual(0.01);
    await context.close();
  }
});

test('iPad timetable 交直切換2 text has the iOS bounds', async ({ browser }) => {
  test.skip(webVisual, 'The Web matrix uses its own baselines.');
  for (const theme of themes) {
    const context = await browser.newContext({ viewport: { width: 744, height: 1133 }, deviceScaleFactor: 2, locale: 'ja-JP', colorScheme: theme });
    await mockCrashlytics(context);
    const page = await context.newPage();
    await seedTimetable(page, true);
    await page.addInitScript(value => { localStorage.setItem('trvis-theme', value); localStorage.setItem('trvis-privacy-accepted', 'yes'); localStorage.setItem('trvis-privacy-version', '2026-12-crashlytics-v1'); }, theme);
    await page.goto('/?testClock=09%3A41%3A00&seedHorizontal=1');
    const expected = PNG.sync.read(fs.readFileSync(path.join(baselineRoot, 'ipad-mini-a17', theme, 'ja', 'dtac-timetable-shiken9091.png')));
    const actual = PNG.sync.read(await page.screenshot());
    const redBounds = (image: PNG) => {
      let left = image.width; let right = 0; let top = image.height;
      for (let y = 2075; y < 2138; y++) for (let x = 100; x < 1100; x++) {
        const i = (y * image.width + x) * 4;
        if (image.data[i] > 180 && image.data[i + 1] < 90 && image.data[i + 2] < 90) {
          left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y);
        }
      }
      return { left, right, top };
    };
    const ios = redBounds(expected);
    const web = redBounds(actual);
    expect(Math.abs(web.left - ios.left), `${theme} 交直切換2 start`).toBeLessThanOrEqual(8);
    expect(Math.abs(web.right - ios.right), `${theme} 交直切換2 end`).toBeLessThanOrEqual(8);
    expect(Math.abs(web.top - ios.top), `${theme} 交直切換2 baseline`).toBeLessThanOrEqual(5);
    await context.close();
  }
});

test('iPad two-line track label matches the iOS line positions', async ({ browser }) => {
  test.skip(webVisual, 'The Web matrix uses its own baselines.');
  const context = await browser.newContext({ viewport: { width: 744, height: 1133 }, deviceScaleFactor: 2, locale: 'ja-JP', colorScheme: 'light' });
  await mockCrashlytics(context);
  const page = await context.newPage();
    await seedTimetable(page, true);
  await page.addInitScript(() => { localStorage.setItem('trvis-theme', 'light'); localStorage.setItem('trvis-privacy-accepted', 'yes'); localStorage.setItem('trvis-privacy-version', '2026-12-crashlytics-v1'); });
  await page.goto('/?testClock=09%3A41%3A00&seedHorizontal=1');
  const expected = PNG.sync.read(fs.readFileSync(path.join(baselineRoot, 'ipad-mini-a17', 'light', 'ja', 'dtac-timetable-shiken9091.png')));
  const actual = PNG.sync.read(await page.screenshot());
  const redLines = (image: PNG) => {
    const lines: [number, number][] = [];
    let start = -1;
    for (let y = 1160; y < 1310; y++) {
      let red = 0;
      for (let x = 915; x < 1030; x++) {
        const i = (y * image.width + x) * 4;
        if (image.data[i] > 180 && image.data[i + 1] < 90 && image.data[i + 2] < 90) red++;
      }
      if (red > 1 && start < 0) start = y;
      if (red <= 1 && start >= 0) { lines.push([start, y - 1]); start = -1; }
    }
    return lines;
  };
  const ios = redLines(expected);
  const web = redLines(actual);
  expect(web).toHaveLength(2);
  for (let i = 0; i < 2; i++) {
    expect(Math.abs(web[i][0] - ios[i][0]), `track line ${i + 1} top`).toBeLessThanOrEqual(8);
    expect(Math.abs(web[i][1] - ios[i][1]), `track line ${i + 1} bottom`).toBeLessThanOrEqual(8);
  }
  await context.close();
});

test('all 160 states are compared with the selected visual baselines', async ({ browser }) => {
  test.setTimeout(600_000);
  const entries: MatrixEntry[] = [];
  const evidenceDir = test.info().outputPath('matrix');
  fs.mkdirSync(evidenceDir, { recursive: true });

  for (const device of devices) for (const theme of themes) for (const lang of languages) {
    const expectedFirst = PNG.sync.read(fs.readFileSync(path.join(baselineRoot, device, theme, lang, `${timetableStates[0]}.png`)));
    const viewport = device === 'ipad-mini-a17' ? { width: 744, height: 1133 } : { width: 852, height: 393 };
    const context = await browser.newContext({ viewport, deviceScaleFactor: device === 'ipad-mini-a17' ? 2 : 3, locale: lang === 'ja' ? 'ja-JP' : 'en-US', colorScheme: theme });
    await mockCrashlytics(context);
    const page = await context.newPage();
    await seedTimetable(page, true);
    await page.addInitScript(value => {
      localStorage.setItem('trvis-theme', value);
      if (new URLSearchParams(location.search).get('privacy') === 'unagreed') localStorage.removeItem('trvis-privacy-accepted');
      else localStorage.setItem('trvis-privacy-accepted', 'yes'); localStorage.setItem('trvis-privacy-version', '2026-12-crashlytics-v1');
    }, theme);
    let stateError = '';
    try {
      if (device === 'iphone' && theme === 'light' && lang === 'ja') await page.setViewportSize({ width: 393, height: 852 });
      await page.goto('/start?privacy=unagreed');
      await expect(page.locator('.start-home-privacy-banner')).toBeVisible();
      const unagreedId = `${device}/${theme}/${lang}/startHome-privacyNotAgreed`;
      const unagreedExpected = PNG.sync.read(fs.readFileSync(path.join(baselineRoot, `${unagreedId}.png`)));
      const unagreedActual = fitToBaseline(PNG.sync.read(await page.screenshot()), unagreedExpected);
      const unagreedMasked = PNG.sync.read(PNG.sync.write(unagreedActual));
      maskLikeIos(unagreedMasked, device);
      const unagreedResult = compare(unagreedMasked, unagreedExpected);
      const unagreedStem = unagreedId.replaceAll('/', '--');
      const unagreedWebImage = path.join(evidenceDir, `${unagreedStem}-web.png`);
      const unagreedDiffImage = path.join(evidenceDir, `${unagreedStem}-diff.png`);
      fs.writeFileSync(unagreedWebImage, PNG.sync.write(unagreedActual));
      if (unagreedResult.diff) fs.writeFileSync(unagreedDiffImage, PNG.sync.write(unagreedResult.diff));
      entries.push({ id: unagreedId, status: isWithinLimit(unagreedResult.fraction) ? 'pass' : 'fail', difference: unagreedResult.fraction, webImage: path.relative(root, unagreedWebImage), diffImage: path.relative(root, unagreedDiffImage) });
      await page.goto('/start');
      await expect(page.locator('.start-home-hero')).toBeVisible();
      const startId = `${device}/${theme}/${lang}/startHome-start`;
      const startExpected = PNG.sync.read(fs.readFileSync(path.join(baselineRoot, `${startId}.png`)));
      const startActual = fitToBaseline(PNG.sync.read(await page.screenshot()), startExpected);
      const startMasked = PNG.sync.read(PNG.sync.write(startActual));
      maskLikeIos(startMasked, device);
      const startResult = compare(startMasked, startExpected);
      const startStem = startId.replaceAll('/', '--');
      const startWebImage = path.join(evidenceDir, `${startStem}-web.png`);
      const startDiffImage = path.join(evidenceDir, `${startStem}-diff.png`);
      fs.writeFileSync(startWebImage, PNG.sync.write(startActual));
      if (startResult.diff) fs.writeFileSync(startDiffImage, PNG.sync.write(startResult.diff));
      entries.push({ id: startId, status: isWithinLimit(startResult.fraction) ? 'pass' : 'fail', difference: startResult.fraction, webImage: path.relative(root, startWebImage), diffImage: path.relative(root, startDiffImage) });
      await page.locator('.start-home-links button').first().click();
      await expect(page.locator('.privacy-document h1')).toBeVisible();
      await expect(page.locator('.privacy-document')).toContainText('任意の利用状況収集');
      await expect(page.locator('.privacy-policy-dialog')).toHaveAttribute('lang', lang);
      await expect(page.locator('.privacy-document')).toHaveAttribute('lang', 'ja');
      const privacyId = `${device}/${theme}/${lang}/privacyPolicy`;
      const privacyExpected = PNG.sync.read(fs.readFileSync(path.join(baselineRoot, `${privacyId}.png`)));
      const privacyActual = fitToBaseline(PNG.sync.read(await page.screenshot()), privacyExpected);
      const privacyMasked = PNG.sync.read(PNG.sync.write(privacyActual));
      maskLikeIos(privacyMasked, device);
      const privacyResult = compare(privacyMasked, privacyExpected);
      const privacyStem = privacyId.replaceAll('/', '--');
      const privacyWebImage = path.join(evidenceDir, `${privacyStem}-web.png`);
      const privacyDiffImage = path.join(evidenceDir, `${privacyStem}-diff.png`);
      fs.writeFileSync(privacyWebImage, PNG.sync.write(privacyActual));
      if (privacyResult.diff) fs.writeFileSync(privacyDiffImage, PNG.sync.write(privacyResult.diff));
      const webPrivacyDifference = !webVisual && !isWithinLimit(privacyResult.fraction);
      entries.push({ id: privacyId, status: webPrivacyDifference ? 'expected-difference' : isWithinLimit(privacyResult.fraction) ? 'pass' : 'fail', reason: webPrivacyDifference ? 'Japanese Web-specific policy and optional Analytics consent, as requested, replace the native policy.' : undefined, difference: privacyResult.fraction, webImage: path.relative(root, privacyWebImage), diffImage: path.relative(root, privacyDiffImage) });
      await page.locator('.privacy-policy-dialog header button').click();
      await page.locator('.start-home-main-actions .server').click();
      await expect(page.locator('.connect-server-dialog')).toBeVisible();
      const serverId = `${device}/${theme}/${lang}/connectServer`;
      const serverExpected = PNG.sync.read(fs.readFileSync(path.join(baselineRoot, `${serverId}.png`)));
      const serverActual = fitToBaseline(PNG.sync.read(await page.screenshot()), serverExpected);
      const serverMasked = PNG.sync.read(PNG.sync.write(serverActual));
      maskLikeIos(serverMasked, device);
      const serverResult = compare(serverMasked, serverExpected);
      const serverStem = serverId.replaceAll('/', '--');
      const serverWebImage = path.join(evidenceDir, `${serverStem}-web.png`);
      const serverDiffImage = path.join(evidenceDir, `${serverStem}-diff.png`);
      fs.writeFileSync(serverWebImage, PNG.sync.write(serverActual));
      if (serverResult.diff) fs.writeFileSync(serverDiffImage, PNG.sync.write(serverResult.diff));
      entries.push({ id: serverId, status: isWithinLimit(serverResult.fraction) ? 'pass' : 'fail', difference: serverResult.fraction, webImage: path.relative(root, serverWebImage), diffImage: path.relative(root, serverDiffImage) });
      await page.locator('.connect-server-heading button').click();
      const chooserPromise = page.waitForEvent('filechooser');
      await page.locator('.start-home-main-actions .file').click();
      await (await chooserPromise).setFiles([]);
      await expect(page.locator('.select-file-dialog')).toHaveCount(0);
      const fileId = `${device}/${theme}/${lang}/selectFile`;
      const fileExpected = PNG.sync.read(fs.readFileSync(path.join(baselineRoot, `${fileId}.png`)));
      const fileActual = fitToBaseline(PNG.sync.read(await page.screenshot()), fileExpected);
      const fileMasked = PNG.sync.read(PNG.sync.write(fileActual));
      maskLikeIos(fileMasked, device);
      const fileResult = compare(fileMasked, fileExpected);
      const fileStem = fileId.replaceAll('/', '--');
      const fileWebImage = path.join(evidenceDir, `${fileStem}-web.png`);
      const fileDiffImage = path.join(evidenceDir, `${fileStem}-diff.png`);
      fs.writeFileSync(fileWebImage, PNG.sync.write(fileActual));
      if (fileResult.diff) fs.writeFileSync(fileDiffImage, PNG.sync.write(fileResult.diff));
      const nativePickerDifference = !webVisual && !isWithinLimit(fileResult.fraction);
      entries.push({ id: fileId, status: nativePickerDifference ? 'expected-difference' : isWithinLimit(fileResult.fraction) ? 'pass' : 'fail', reason: nativePickerDifference ? 'Web launches the browser file picker directly, without the native storage dialog, as requested.' : undefined, difference: fileResult.fraction, webImage: path.relative(root, fileWebImage), diffImage: path.relative(root, fileDiffImage) });

      await page.locator('.start-home-links button').last().click();
      await expect(page.locator('.third-party-list button span').getByText('firebase', { exact: true })).toBeVisible();
      const licensesId = `${device}/${theme}/${lang}/thirdPartyLicenses`;
      const licensesExpected = PNG.sync.read(fs.readFileSync(path.join(baselineRoot, `${licensesId}.png`)));
      const licensesActual = fitToBaseline(PNG.sync.read(await page.screenshot()), licensesExpected);
      const licensesMasked = PNG.sync.read(PNG.sync.write(licensesActual));
      maskLikeIos(licensesMasked, device);
      const licensesResult = compare(licensesMasked, licensesExpected);
      const licensesStem = licensesId.replaceAll('/', '--');
      const licensesWebImage = path.join(evidenceDir, `${licensesStem}-web.png`);
      const licensesDiffImage = path.join(evidenceDir, `${licensesStem}-diff.png`);
      fs.writeFileSync(licensesWebImage, PNG.sync.write(licensesActual));
      if (licensesResult.diff) fs.writeFileSync(licensesDiffImage, PNG.sync.write(licensesResult.diff));
      entries.push({ id: licensesId, status: isWithinLimit(licensesResult.fraction) ? 'pass' : 'fail', difference: licensesResult.fraction, webImage: path.relative(root, licensesWebImage), diffImage: path.relative(root, licensesDiffImage) });
      await page.locator('.third-party-dialog header button').click();
      await page.locator('.start-home-demo').click();
      await expect(page.locator('.start-home-group-list button')).toHaveCount(4);
      const homeId = `${device}/${theme}/${lang}/startHome-home`;
      const homeExpected = PNG.sync.read(fs.readFileSync(path.join(baselineRoot, `${homeId}.png`)));
      const homeActual = fitToBaseline(PNG.sync.read(await page.screenshot()), homeExpected);
      const homeMasked = PNG.sync.read(PNG.sync.write(homeActual));
      maskLikeIos(homeMasked, device);
      const homeResult = compare(homeMasked, homeExpected);
      const homeStem = homeId.replaceAll('/', '--');
      const homeWebImage = path.join(evidenceDir, `${homeStem}-web.png`);
      const homeDiffImage = path.join(evidenceDir, `${homeStem}-diff.png`);
      fs.writeFileSync(homeWebImage, PNG.sync.write(homeActual));
      if (homeResult.diff) fs.writeFileSync(homeDiffImage, PNG.sync.write(homeResult.diff));
      entries.push({ id: homeId, status: isWithinLimit(homeResult.fraction) ? 'pass' : 'fail', difference: homeResult.fraction, webImage: path.relative(root, homeWebImage), diffImage: path.relative(root, homeDiffImage) });
      await page.evaluate(color => {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="${color}"/></svg>`;
        window.dispatchEvent(new CustomEvent('trvis:server-icon', { detail: `data:image/svg+xml,${encodeURIComponent(svg)}` }));
      }, theme === 'dark' ? '#F26419' : '#2E86AB');
      await expect(page.locator('.start-home-source-icon')).toBeVisible();
      const iconId = `${device}/${theme}/${lang}/startHome-serverIcon`;
      const iconExpected = PNG.sync.read(fs.readFileSync(path.join(baselineRoot, `${iconId}.png`)));
      const iconActual = fitToBaseline(PNG.sync.read(await page.screenshot()), iconExpected);
      const iconMasked = PNG.sync.read(PNG.sync.write(iconActual));
      maskLikeIos(iconMasked, device);
      const iconResult = compare(iconMasked, iconExpected);
      const iconStem = iconId.replaceAll('/', '--');
      const iconWebImage = path.join(evidenceDir, `${iconStem}-web.png`);
      const iconDiffImage = path.join(evidenceDir, `${iconStem}-diff.png`);
      fs.writeFileSync(iconWebImage, PNG.sync.write(iconActual));
      if (iconResult.diff) fs.writeFileSync(iconDiffImage, PNG.sync.write(iconResult.diff));
      entries.push({ id: iconId, status: isWithinLimit(iconResult.fraction) ? 'pass' : 'fail', difference: iconResult.fraction, webImage: path.relative(root, iconWebImage), diffImage: path.relative(root, iconDiffImage) });
      if (device === 'iphone' && theme === 'light' && lang === 'ja') await page.setViewportSize(viewport);
      await page.goto('/?testClock=09%3A41%3A00&seedHorizontal=1');
      await expect(page.locator('.trvis-timetable tbody tr[data-row-id]')).toHaveCount(18);
      for (const screen of timetableStates) {
        if (screen.endsWith('-remarks')) await page.getByRole('button', { name: '注意事項を開く' }).click({ timeout: 5_000 });
        if (screen.endsWith('-open')) await page.getByRole('button', { name: '列車情報を開く' }).click({ timeout: 5_000 });
        if (screen === 'dtac-timetable') {
          await page.getByRole('button', { name: '注意事項を閉じる' }).click({ timeout: 5_000 });
          await page.getByRole('button', { name: '列車情報を閉じる' }).click({ timeout: 5_000 });
          await page.getByRole('button', { name: 'メニュー' }).click({ timeout: 5_000 });
          await page.getByRole('option', { name: /文字9094/ }).click({ timeout: 5_000 });
          await page.getByRole('button', { name: 'メニュー' }).click({ timeout: 5_000 });
        }
        const id = `${device}/${theme}/${lang}/${screen}`;
        const expected = PNG.sync.read(fs.readFileSync(path.join(baselineRoot, `${id}.png`)));
        const bytes = await page.screenshot();
        const actual = fitToBaseline(PNG.sync.read(bytes), expected);
        const masked = PNG.sync.read(PNG.sync.write(actual));
        maskLikeIos(masked, device);
        const result = compare(masked, expected);
        const stem = id.replaceAll('/', '--');
        const webImage = path.join(evidenceDir, `${stem}-web.png`);
        fs.writeFileSync(webImage, PNG.sync.write(actual));
        const diffImage = result.diff ? path.join(evidenceDir, `${stem}-diff.png`) : undefined;
        if (diffImage && result.diff) fs.writeFileSync(diffImage, PNG.sync.write(result.diff));
        entries.push({ id, status: isWithinLimit(result.fraction) ? 'pass' : 'fail', difference: result.fraction, webImage: path.relative(root, webImage), diffImage: diffImage ? path.relative(root, diffImage) : undefined });
      }
      if (device === 'iphone') await page.setViewportSize({ width: 393, height: 852 });
      await page.getByRole('tab', { name: '簡易ハコ' }).click();
      for (const screen of hakoStates) {
        if (screen === 'dtac-hako-shiken9091') {
          await page.locator('.train-option').filter({ hasText: '試単9091' }).evaluate((element: HTMLElement) => element.click());
        }
        if (screen.endsWith('-remarks')) await page.getByRole('button', { name: '注意事項を開く' }).click();
        const id = `${device}/${theme}/${lang}/${screen}`;
        const expected = PNG.sync.read(fs.readFileSync(path.join(baselineRoot, `${id}.png`)));
        const actual = fitToBaseline(PNG.sync.read(await page.screenshot()), expected);
        const masked = PNG.sync.read(PNG.sync.write(actual));
        maskLikeIos(masked, device);
        const result = compare(masked, expected);
        const stem = id.replaceAll('/', '--');
        const webImage = path.join(evidenceDir, `${stem}-web.png`);
        const diffImage = path.join(evidenceDir, `${stem}-diff.png`);
        fs.writeFileSync(webImage, PNG.sync.write(actual));
        if (result.diff) fs.writeFileSync(diffImage, PNG.sync.write(result.diff));
        entries.push({ id, status: isWithinLimit(result.fraction) ? 'pass' : 'fail', difference: result.fraction, webImage: path.relative(root, webImage), diffImage: path.relative(root, diffImage) });
      }
      await page.goto('/?testClock=09%3A41%3A00&seedHakoDiagram=1');
      await page.getByRole('tab', { name: '簡易ハコ' }).click();
      await expect(page.locator(device === 'iphone' ? '.hako-simple-route .hako-train-button' : '.hako-diagram-canvas .hako-train-button').first()).toBeVisible();
      if (device === 'ipad-mini-a17') await expect(page.locator('.phone-clock')).toHaveText('09:41:00');
      const diagramId = `${device}/${theme}/${lang}/dtac-hako-diagram`;
      const diagramExpected = PNG.sync.read(fs.readFileSync(path.join(baselineRoot, `${diagramId}.png`)));
      const diagramActual = fitToBaseline(PNG.sync.read(await page.screenshot()), diagramExpected);
      const diagramMasked = PNG.sync.read(PNG.sync.write(diagramActual));
      maskLikeIos(diagramMasked, device);
      const diagramResult = compare(diagramMasked, diagramExpected);
      const diagramStem = diagramId.replaceAll('/', '--');
      const diagramWebImage = path.join(evidenceDir, `${diagramStem}-web.png`);
      const diagramDiffImage = path.join(evidenceDir, `${diagramStem}-diff.png`);
      fs.writeFileSync(diagramWebImage, PNG.sync.write(diagramActual));
      if (diagramResult.diff) fs.writeFileSync(diagramDiffImage, PNG.sync.write(diagramResult.diff));
      entries.push({ id: diagramId, status: isWithinLimit(diagramResult.fraction) ? 'pass' : 'fail', difference: diagramResult.fraction, webImage: path.relative(root, diagramWebImage), diffImage: path.relative(root, diagramDiffImage) });
      if (device === 'iphone') await page.setViewportSize(viewport);
      await page.goto('/?seedHorizontal=1');
      await expect(page.getByRole('button', { name: '電車時刻表' })).toBeEnabled();
      await page.getByRole('button', { name: '電車時刻表' }).click();
      await expect(page.locator('.horizontal-app-page')).toBeVisible();
      const horizontalId = `${device}/${theme}/${lang}/horizontalTimetable`;
      const horizontalExpected = PNG.sync.read(fs.readFileSync(path.join(baselineRoot, `${horizontalId}.png`)));
      const horizontalActual = fitToBaseline(PNG.sync.read(await page.screenshot()), horizontalExpected);
      const horizontalMasked = PNG.sync.read(PNG.sync.write(horizontalActual));
      maskLikeIos(horizontalMasked, device);
      const horizontalResult = compare(horizontalMasked, horizontalExpected);
      // The Web viewer intentionally fills the area below AppBar, including in dark landscape.
      // The iOS capture still has 60px side margins and a bottom gap. Check the requested
      // geometry directly; Web baselines continue to compare every pixel of this screen.
      const appBar = (await page.locator('.horizontal-app-page header').boundingBox())!;
      expect(await page.locator('.horizontal-app-page main').boundingBox()).toEqual({ x: 0, y: appBar.height, width: viewport.width, height: viewport.height - appBar.height });
      const fullAreaDifference = !webVisual && !isWithinLimit(horizontalResult.fraction);
      const horizontalStem = horizontalId.replaceAll('/', '--');
      const horizontalWebImage = path.join(evidenceDir, `${horizontalStem}-web.png`);
      const horizontalDiffImage = path.join(evidenceDir, `${horizontalStem}-diff.png`);
      fs.writeFileSync(horizontalWebImage, PNG.sync.write(horizontalActual));
      if (horizontalResult.diff) fs.writeFileSync(horizontalDiffImage, PNG.sync.write(horizontalResult.diff));
      entries.push({ id: horizontalId, status: fullAreaDifference ? 'expected-difference' : isWithinLimit(horizontalResult.fraction) ? 'pass' : 'fail', reason: fullAreaDifference ? 'Web fills the entire area below AppBar as requested; the iOS capture has side and bottom margins.' : undefined, difference: horizontalResult.fraction, webImage: path.relative(root, horizontalWebImage), diffImage: path.relative(root, horizontalDiffImage) });
      if (device === 'iphone') await page.setViewportSize({ width: 393, height: 852 });
      await page.goto('/settings');
      await expect(page.locator('.settings-page')).toBeVisible();
      await expect(page.locator('.analytics-preferences input')).not.toBeChecked();
      await expect(page.locator('.analytics-preferences')).toContainText('Google Analytics');
      const settingsId = `${device}/${theme}/${lang}/settings`;
      const settingsExpected = PNG.sync.read(fs.readFileSync(path.join(baselineRoot, `${settingsId}.png`)));
      const settingsActual = fitToBaseline(PNG.sync.read(await page.screenshot()), settingsExpected);
      const settingsMasked = PNG.sync.read(PNG.sync.write(settingsActual));
      maskLikeIos(settingsMasked, device);
      const settingsResult = compare(settingsMasked, settingsExpected);
      const settingsStem = settingsId.replaceAll('/', '--');
      const settingsWebImage = path.join(evidenceDir, `${settingsStem}-web.png`);
      const settingsDiffImage = path.join(evidenceDir, `${settingsStem}-diff.png`);
      fs.writeFileSync(settingsWebImage, PNG.sync.write(settingsActual));
      if (settingsResult.diff) fs.writeFileSync(settingsDiffImage, PNG.sync.write(settingsResult.diff));
      // The native baseline has no Web Analytics preference. An intentional
      // difference is allowed only if the remaining shared UI still meets 10%.
      let analyticsPreferenceDifference = false;
      if (!webVisual && !isWithinLimit(settingsResult.fraction)) {
        const sharedActual = PNG.sync.read(PNG.sync.write(settingsMasked));
        const sharedExpected = PNG.sync.read(PNG.sync.write(settingsExpected));
        const box = (await page.locator('.settings-card').filter({ has: page.locator('.analytics-preferences') }).boundingBox())!;
        const scale = sharedActual.width / page.viewportSize()!.width;
        for (const picture of [sharedActual, sharedExpected]) {
          for (let y = Math.max(0, Math.floor(box.y * scale)); y < Math.min(picture.height, Math.ceil((box.y + box.height) * scale)); y++) {
            for (let x = Math.max(0, Math.floor(box.x * scale)); x < Math.min(picture.width, Math.ceil((box.x + box.width) * scale)); x++) {
              const offset = (y * picture.width + x) * 4;
              picture.data[offset] = picture.data[offset + 1] = picture.data[offset + 2] = 0;
              picture.data[offset + 3] = 255;
            }
          }
        }
        analyticsPreferenceDifference = isWithinLimit(compare(sharedActual, sharedExpected).fraction);
      }
      entries.push({ id: settingsId, status: analyticsPreferenceDifference ? 'expected-difference' : isWithinLimit(settingsResult.fraction) ? 'pass' : 'fail', reason: analyticsPreferenceDifference ? 'Web-only Analytics preference; shared settings UI remains within 10% when that control is excluded.' : undefined, difference: settingsResult.fraction, webImage: path.relative(root, settingsWebImage), diffImage: path.relative(root, settingsDiffImage) });
      if (device === 'iphone') await page.setViewportSize(viewport);
      await page.goto('/?testClock=09%3A41%3A00&seedNotification=1');
      await expect(page.locator('.notification-banner')).toBeVisible();
      await expect(page.locator('.title-bar h1')).toHaveText('文字9094');
      for (const notificationScreen of ['notification-banner', 'notification-popup'] as const) {
        if (notificationScreen === 'notification-popup') await page.locator('.notification-banner strong').click();
        const id = `${device}/${theme}/${lang}/${notificationScreen}`;
        const expected = PNG.sync.read(fs.readFileSync(path.join(baselineRoot, `${id}.png`)));
        const actual = fitToBaseline(PNG.sync.read(await page.screenshot()), expected);
        const masked = PNG.sync.read(PNG.sync.write(actual));
        maskLikeIos(masked, device);
        const result = compare(masked, expected);
        const stem = id.replaceAll('/', '--');
        const webImage = path.join(evidenceDir, `${stem}-web.png`);
        const diffImage = path.join(evidenceDir, `${stem}-diff.png`);
        fs.writeFileSync(webImage, PNG.sync.write(actual));
        if (result.diff) fs.writeFileSync(diffImage, PNG.sync.write(result.diff));
        entries.push({ id, status: isWithinLimit(result.fraction) ? 'pass' : 'fail', difference: result.fraction, webImage: path.relative(root, webImage), diffImage: path.relative(root, diffImage) });
      }
    } catch (error) {
      stateError = error instanceof Error ? error.message.split('\n')[0] : String(error);
    }
    await context.close();
    for (const screen of screens) {
      const id = `${device}/${theme}/${lang}/${screen}`;
      if (entries.some(entry => entry.id === id)) continue;
      entries.push({ id, status: 'unimplemented', reason: stateError || 'Matching MAUI screen and fixture are not implemented in the Web app' });
    }
    expect([expectedFirst.width, expectedFirst.height]).toEqual(device === 'ipad-mini-a17' ? [1488, 2266] : [2556, 1178]);
  }

  entries.sort((a, b) => a.id.localeCompare(b.id));
  if (!webVisual) for (const entry of entries) {
    const iosImage = path.join(evidenceDir, `${entry.id.replaceAll('/', '--')}-ios.png`);
    fs.copyFileSync(path.join(baselineRoot, `${entry.id}.png`), iosImage);
    entry.iosImage = path.relative(root, iosImage);
  }
  const reportPath = test.info().outputPath('matrix-results.json');
  fs.writeFileSync(reportPath, JSON.stringify({ baseline: webVisual ? 'web' : 'ios', threshold: `${webVisual ? '<' : '<='}${limit * 100}%`, entries }, null, 2) + '\n');
  await test.info().attach('matrix-results.json', { path: reportPath, contentType: 'application/json' });
  const passed = entries.filter(entry => entry.status === 'pass');
  const failed = entries.filter(entry => entry.status === 'fail');
  const missing = entries.filter(entry => entry.status === 'unimplemented');
  const expectedDifferences = entries.filter(entry => entry.status === 'expected-difference');
  console.log(`${webVisual ? 'Web' : 'iOS/Web'} Visual Regression: ${passed.length} pass, ${failed.length} ${webVisual ? 'at least' : 'over'} ${limit * 100}%, ${missing.length} unimplemented, ${expectedDifferences.length} expected differences, ${entries.length} total`);
  for (const entry of [...passed, ...failed, ...expectedDifferences]) console.log(`${entry.id}: ${((entry.difference ?? 1) * 100).toFixed(2)}% ${entry.status}${entry.reason ? ` (${entry.reason})` : ''}`);
  expect(entries).toHaveLength(160);
  expect(failed.length + missing.length, 'See matrix-results.json for every state and its Web result').toBe(0);
});
