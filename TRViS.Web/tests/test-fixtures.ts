import fs from 'node:fs';
import { test as base, type BrowserContext, type Page } from '@playwright/test';
export * from '@playwright/test';

export const crashTelemetryPattern = /https:\/\/(?:clienttelemetry|firebasetelemetry)(?:\.[a-z0-9-]+\.rep)?\.googleapis\.com\/|\/__trvis_crashlytics_test__\//;

export async function mockCrashlytics(context: BrowserContext) {
  await context.addInitScript(() => sessionStorage.setItem('trvis-crashlytics-test-mode', 'mock'));
  await context.route(/https:\/\/[^/]*(google|firebase)[^/]*\//, route => route.abort());
  // Tests must never create production crash sessions or reports.
  await context.route(crashTelemetryPattern, route => route.fulfill({ json: {
    samplingRate: 1, enablementState: 'TELEMETRY_ENABLEMENT_STATE_ENABLED',
  } }));
}

export const test = base.extend({
  context: async ({ context }, use) => {
    await mockCrashlytics(context);
    await use(context);
  },
});

/** Explicitly provide a fixture for loaded-timetable tests; production never seeds it. */
export async function seedTimetable(page: Page, resetEachNavigation = false) {
  const data = fs.readFileSync('apps/web/public/sample_data.json', 'utf8');
  await page.addInitScript(({ data, resetEachNavigation }) => {
    const route = location.hash.startsWith('#/') ? location.hash.slice(1) : location.pathname;
    if (!['/', '/TRViS/'].includes(route)) return;
    if (resetEachNavigation || !sessionStorage.getItem('trvis-upload') && !sessionStorage.getItem('trvis-active-timetable')) {
      sessionStorage.setItem('trvis-upload', data);
      sessionStorage.setItem('trvis-upload-name', 'サンプルデータ');
    }
  }, { data, resetEachNavigation });
}

/** Hand a custom timetable to the viewer the way Home does (session hand-off), then reload in place. */
export async function loadJson(page: Page, file: { name: string; mimeType?: string; buffer: Buffer }) {
  await page.evaluate(([name, text]) => {
    sessionStorage.setItem('trvis-upload', text);
    sessionStorage.setItem('trvis-upload-name', name);
  }, [file.name, file.buffer.toString('utf8')]);
  await page.reload();
}

/** Connect to a sync server the way Home does: hand the endpoint over via the session, then reload in place. */
export async function connectServer(page: Page, endpoint: string) {
  await page.evaluate(url => sessionStorage.setItem('trvis-server-url', url), endpoint);
  await page.reload();
}

/** Client-side navigation (no reload), for flows that no longer have an in-app link. */
export async function spaNavigate(page: Page, route: string) {
  await page.evaluate(route => { history.pushState(null, '', route); window.dispatchEvent(new PopStateEvent('popstate')); }, route);
}
