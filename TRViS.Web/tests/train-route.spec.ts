import { trainRouteSummary, type Train } from '@trvis/core';
import { test, expect, seedTimetable } from './test-fixtures';

const train: Train = { Id: 'route', TrainNumber: 'Route123', Destination: '旧行先', TimetableRows: [
  { Id: 'info-first', StationName: '案内', IsInfoRow: true, Departure: '00:00' },
  { Id: 'first', StationName: '[b]始発[/b]', Arrive: '8:01:05', Departure: '8:02:30' },
  { Id: 'last', StationName: '<b>終着</b>', Arrive: '25:07:45', Departure: '25:08:00' },
  { Id: 'info-last', StationName: '案内', IsInfoRow: true, Arrive: '00:00' },
] };

test('route summary uses endpoint times without seconds and handles missing data', () => {
  expect(trainRouteSummary(train)).toBe('始発(08:02) ~ 終着(25:07)');
  expect(trainRouteSummary({ ...train, TimetableRows: [] })).toBe('—(--:--) ~ —(--:--)');
  expect(trainRouteSummary({ ...train, TimetableRows: [
    { Id: 'a', StationName: 'A', Arrive: '9:03' }, { Id: 'b', StationName: 'B', Departure: '10:04' },
  ] })).toBe('A(09:03) ~ B(10:04)');
});

test('menu displays route instead of destination and searches endpoint names', async ({ page }) => {
  await seedTimetable(page);
  await page.addInitScript(() => {
    localStorage.setItem('trvis-privacy-accepted', 'yes');
    localStorage.setItem('trvis-privacy-version', '2026-12-crashlytics-v1');
  });
  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles({ name: 'route.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify([{ Id: 'g', Name: 'Group', Works: [{ Id: 'w', Name: 'Work', Trains: [train] }] }])) });
  await page.getByRole('button', { name: 'メニュー', exact: true }).click();
  await expect(page.locator('.train-route')).toHaveText('始発(08:02) ~ 終着(25:07)');
  await page.locator('#train-search').fill('終着');
  await expect(page.locator('.train-option')).toHaveCount(1);
  await page.locator('#train-search').fill('存在しない駅');
  await expect(page.locator('.train-option')).toHaveCount(0);
});
