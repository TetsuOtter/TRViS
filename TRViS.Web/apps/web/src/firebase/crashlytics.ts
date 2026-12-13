import { hasPrivacyConsent } from '../privacyConsent';
import { crashReportingMode } from '../crashlytics/environment';
import type { CrashReport } from '../crashlytics/reporting';

type Runtime = { sdk: typeof import('firebase/crashlytics'); instance: import('firebase/crashlytics').Crashlytics };
let initializing: Promise<Runtime | null> | null = null;
let guarded = false;
export const mayReportCrashes = () => hasPrivacyConsent() && crashReportingMode() !== 'disabled';

function guardTransport() {
  if (guarded) return;
  guarded = true;
  const fetch = window.fetch.bind(window);
  const isCloudTelemetry = (url: URL) => /^(?:clienttelemetry|firebasetelemetry)(?:\.[a-z0-9-]+\.rep)?\.googleapis\.com$/.test(url.hostname);
  const isTelemetry = (url: URL) => isCloudTelemetry(url) || url.pathname.includes('/__trvis_crashlytics_test__/');
  window.fetch = (input, init) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, location.href);
    // Leave ordinary app/sync/PDF fetches alone; guard only SDK telemetry.
    if (!isTelemetry(url)) return fetch(input, init);
    if (!mayReportCrashes()) return Promise.reject(new DOMException('Reporting disabled', 'AbortError'));
    if (crashReportingMode() === 'mock' && isCloudTelemetry(url)) {
      if (url.pathname.endsWith('/clientConfig')) return Promise.resolve(Response.json({ samplingRate: 1, enablementState: 'TELEMETRY_ENABLEMENT_STATE_ENABLED' }));
      return Promise.reject(new DOMException('Production telemetry disabled in tests', 'AbortError'));
    }
    return fetch(input, init);
  };
  const beacon = navigator.sendBeacon?.bind(navigator);
  if (beacon) navigator.sendBeacon = (target, data) => {
    const url = new URL(target, location.href);
    if (!isTelemetry(url)) return beacon(target, data);
    return mayReportCrashes() && !(crashReportingMode() === 'mock' && isCloudTelemetry(url)) && beacon(target, data);
  };
}

export function prepareCrashlytics(): Promise<Runtime | null> {
  if (!mayReportCrashes()) return Promise.resolve(null);
  if (!initializing) initializing = (async () => {
    guardTransport();
    const [app, sdk] = await Promise.all([import('./app'), import('firebase/crashlytics')]);
    if (!mayReportCrashes()) return null;
    const mode = crashReportingMode();
    const instance = sdk.getCrashlytics(app.getFirebaseApp(), {
      captureUnhandledErrors: false,
      registerGlobalLoggerProvider: false,
      features: [],
      appVersion: import.meta.env.VITE_APP_VERSION,
      ...(mode === 'mock' ? { endpointUrl: new URL('__trvis_crashlytics_test__/', new URL(import.meta.env.BASE_URL, location.href)).href } : {}),
    });
    return { sdk, instance };
  })().catch(() => null);
  return initializing;
}

export async function recordCrash(report: CrashReport): Promise<void> {
  const runtime = await prepareCrashlytics();
  if (!runtime || !mayReportCrashes()) return;
  const error = new Error('Unhandled application error');
  error.name = report.name;
  error.stack = report.stack;
  runtime.sdk.recordError(runtime.instance, error);
  await runtime.sdk.flush(runtime.instance).catch(() => {});
}
