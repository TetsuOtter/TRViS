import { expect, test } from './test-fixtures';
import { parseTimetableJson, orderTrains } from '@trvis/core';
import fs from 'node:fs';
const sample = fs.readFileSync('../TRViS.IO.Tests/Resources/db.sample.json', 'utf8');
const url = 'https://raw.githubusercontent.com/TetsuOtter/TRViS/refs/heads/main/TRViS.IO.Tests/Resources/db.sample.json';

test('native JSON sample permits omitted IDs and retains its train chain', () => {
  const groups = parseTimetableJson(sample);
  expect(groups.map(group => group.Name)).toEqual(['WorkGroup01', 'WorkGroup02']);
  const ids = groups.flatMap(group => [group.Id, ...group.Works.flatMap(work => [work.Id, ...work.Trains.flatMap(train => [train.Id, ...train.TimetableRows.map(row => row.Id)])])]);
  expect(ids.every(id => typeof id === 'string' && id.length > 0)).toBe(true);
  expect(new Set(ids).size).toBe(ids.length);
  expect(orderTrains(groups[0].Works[0].Trains).map(train => train.TrainNumber)).toEqual(['WG01-W01-Train01', 'WG01-W01-Train02']);
  expect(parseTimetableJson(groups)).toEqual(groups);
  expect(JSON.parse(sample)[0]).not.toHaveProperty('Id');
});

test('null and empty IDs are generated, supplied IDs and explicit chain endings are preserved', () => {
  const input = [{ Id: null, Name: 'G', Works: [{ Id: '', Name: 'W', Trains: [{ Id: 'first', NextTrainId: '', TimetableRows: [{ Id: null, StationName: 'A' }] }, { Id: 'second', TimetableRows: [] }] }] }];
  const group = parseTimetableJson(input)[0];
  expect(group.Id).toBeTruthy(); expect(group.Works[0].Id).toBeTruthy();
  expect(group.Works[0].Trains.map(train => train.Id)).toEqual(['first', 'second']);
  expect(group.Works[0].Trains[0].NextTrainId).toBe('');
  expect(() => parseTimetableJson([{ ...input[0], Id: 123 }])).toThrow('Id は文字列');
});

test('reported GitHub JSON URL loads its real stations', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('trvis-privacy-accepted', 'yes'); localStorage.setItem('trvis-privacy-version', '2026-12-crashlytics-v1'); });
  await page.route(url, route => route.fulfill({ contentType: 'application/json', body: route.request().method() === 'HEAD' ? '' : sample }));
  await page.goto('/start'); await page.locator('.start-home-main-actions .server').click();
  await page.getByRole('textbox', { name: 'URL', exact: true }).fill(url);
  page.on('dialog', dialog => void dialog.accept());
  await page.getByRole('button', { name: '読み込む', exact: true }).click();
  await expect(page.locator('.title-bar h1')).toHaveText('WG01-W01-Train01');
  await expect(page.locator('.trvis-timetable tr[data-row-id]')).toHaveCount(3);
  await expect(page.locator('.station-name').first()).toContainText('StaName01');
  await expect(page.locator('.next-train-button')).toContainText('の時刻表へ');
  await page.locator('.next-train-button').click();
  await expect(page.locator('.title-bar h1')).toHaveText('WG01-W01-Train02');
});

for (const viewport of [{ width: 393, height: 852 }, { width: 852, height: 393 }]) test(`Home selection follows the iOS two-step picker at ${viewport.width}px`, async ({ page }) => {
  await page.setViewportSize(viewport);
  await page.addInitScript(() => { localStorage.setItem('trvis-privacy-accepted', 'yes'); localStorage.setItem('trvis-privacy-version', '2026-12-crashlytics-v1'); });
  const data = JSON.parse(sample);
  data.push({ Name: 'OnlyGroup', Works: [{ Name: 'OnlyWork', Trains: [{ TrainNumber: 'ONLY', TimetableRows: [] }] }] });
  await page.goto('/start');
  await page.locator('input[type=file]').setInputFiles({ name: 'native.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  const open = page.getByRole('button', { name: '開く', exact: true });
  await expect(open).toBeDisabled(); await expect(page.locator('.start-home-work-list')).toHaveCount(0);
  await page.locator('.start-home-group-list button').filter({ hasText: 'WorkGroup01' }).click();
  await expect(page.locator('.start-home-group-list')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Work Groupを変更', exact: true })).toContainText('WorkGroup01');
  await expect(page.locator('.start-home-work-list button')).toHaveCount(2); await expect(open).toBeDisabled();
  expect(await page.evaluate(() => sessionStorage.getItem('trvis-selected-group'))).toBeNull();
  await page.locator('.start-home-work-list button').last().click();
  await expect(page.getByRole('button', { name: 'Workを変更', exact: true })).toContainText('WG01-Work02');
  await expect(open).toBeEnabled(); await expect(page.locator('.start-home-work-list')).toHaveCount(0);
  await page.getByRole('button', { name: 'Workを変更', exact: true }).click();
  await expect(open).toBeDisabled(); await expect(page.locator('.start-home-work-list button')).toHaveCount(2);
  await page.getByRole('button', { name: 'Work Groupを変更', exact: true }).click();
  await expect(page.locator('.start-home-work-list')).toHaveCount(0);
  await page.locator('.start-home-group-list button').filter({ hasText: 'WorkGroup02' }).click();
  await expect(open).toBeDisabled(); await expect(page.locator('.start-home-work-list button')).toHaveCount(0);
  await page.getByRole('button', { name: 'Work Groupを変更', exact: true }).click();
  await page.locator('.start-home-group-list button').filter({ hasText: 'OnlyGroup' }).click();
  await expect(page.getByRole('button', { name: 'Workを変更', exact: true })).toContainText('OnlyWork');
  await expect(open).toBeEnabled();
  const box = (await open.boundingBox())!; expect(box.y + box.height).toBeLessThan(viewport.height);
  await open.click(); await expect(page.locator('.title-bar h1')).toHaveText('ONLY');
  await page.getByRole('button', { name: 'メニュー', exact: true }).click(); await page.getByRole('link', { name: '設定', exact: true }).click();
  await page.getByRole('link', { name: 'メニュー', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Work Groupを変更', exact: true })).toContainText('OnlyGroup');
  await expect(page.getByRole('button', { name: 'Workを変更', exact: true })).toContainText('OnlyWork');
});

test('a single WorkGroup initially selects its first Work, but Change leaves a choice', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('trvis-privacy-accepted', 'yes'); localStorage.setItem('trvis-privacy-version', '2026-12-crashlytics-v1'); });
  await page.goto('/start');
  await page.locator('input[type=file]').setInputFiles({ name: 'single.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify([JSON.parse(sample)[0]])) });
  await expect(page.getByRole('button', { name: 'Workを変更', exact: true })).toContainText('WG01-Work01');
  await page.getByRole('button', { name: 'Workを変更', exact: true }).click();
  await expect(page.locator('.start-home-work-list button')).toHaveCount(2);
  await expect(page.getByRole('button', { name: '開く', exact: true })).toBeDisabled();
});
