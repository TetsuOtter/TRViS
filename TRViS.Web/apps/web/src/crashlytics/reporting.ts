import { useEffect } from 'react';
import { privacyConsentEvent } from '../privacyConsent';
import { mayReportCrashes, prepareCrashlytics, recordCrash } from '../firebase/crashlytics';

export type CrashReport = { name: string; stack: string };
const names = new Set(['Error', 'TypeError', 'RangeError', 'ReferenceError', 'SyntaxError', 'URIError', 'EvalError', 'AggregateError']);

// Keep useful source locations without forwarding exception messages, arbitrary
// thrown objects, app URLs, user-provided filenames, or remote server URLs.
export function sanitizeCrash(error: unknown): CrashReport {
  let name = 'Error';
  let stack = '';
  try {
    if (error instanceof Error) {
      if (names.has(error.name)) name = error.name;
      stack = error.stack ?? '';
    }
  } catch { /* A rejected object can have throwing getters. */ }
  const frames: string[] = [];
  for (const line of stack.split('\n').slice(1, 30)) {
    const match = line.match(/(https?:\/\/[^\s)]+?):(\d+):(\d+)/);
    if (!match) continue;
    try {
      const url = new URL(match[1]);
      const base = new URL(import.meta.env.BASE_URL, location.href).pathname;
      const relativePath = url.pathname.slice(base.length);
      if (url.origin !== location.origin || !url.pathname.startsWith(base)
        || !/^(assets\/[\w.-]+\.m?js|src\/[\w/.-]+\.[jt]sx?)$/.test(relativePath)) continue;
      frames.push(`    at app (${url.origin}${url.pathname}:${match[2]}:${match[3]})`);
    } catch { /* Ignore malformed source locations. */ }
  }
  return { name, stack: `${name}: Unhandled application error\n${frames.slice(0, 20).join('\n')}` };
}

export function reportCrash(error: unknown): void {
  if (!mayReportCrashes()) return;
  void recordCrash(sanitizeCrash(error));
}

export function useCrashReporting(accepted: boolean): void {
  useEffect(() => {
    const onError = (event: ErrorEvent) => { if (event.error) reportCrash(event.error); };
    const onRejection = (event: PromiseRejectionEvent) => reportCrash(event.reason);
    const sync = () => { void prepareCrashlytics(); };
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    window.addEventListener('storage', sync);
    window.addEventListener('pageshow', sync);
    window.addEventListener(privacyConsentEvent, sync);
    sync();
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
      window.removeEventListener('storage', sync);
      window.removeEventListener('pageshow', sync);
      window.removeEventListener(privacyConsentEvent, sync);
    };
  }, []);
  useEffect(() => { if (accepted) void prepareCrashlytics(); }, [accepted]);
}
