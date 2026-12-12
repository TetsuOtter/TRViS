import { useEffect } from 'react';
import { analyticsConsentEvent, mayCollectAnalytics } from './consent';
import { privacyConsentEvent, reloadAfterConsentChange } from '../privacyConsent';
import { firebaseConfig } from '../firebase/firebase-config';
export type AnalyticsScreen = 'start' | 'settings' | 'timetable' | 'horizontal';
type Runtime = { sdk: typeof import('firebase/analytics'); instance: import('firebase/analytics').Analytics };
let initializing: Promise<Runtime | null> | null = null;
let runtime: Runtime | null = null;
let screen: AnalyticsScreen = 'start';
let lastSent: AnalyticsScreen | null = null;
let wasAllowed = false;
export function stopAnalytics(): void {
  Object.assign(window, { [`ga-disable-${firebaseConfig.measurementId}`]: true });
  for (const script of document.scripts) {
    if (!script.src.includes('googletagmanager.com/gtag/js')) continue;
    const id = new URL(script.src).searchParams.get('id');
    if (id) Object.assign(window, { [`ga-disable-${id}`]: true });
  }
  if (runtime) runtime.sdk.setAnalyticsCollectionEnabled(runtime.instance, false);
}
function prepareAnalytics(): Promise<Runtime | null> {
  if (!initializing) initializing = (async () => {
    const [app, sdk] = await Promise.all([import('../firebase/app'), import('firebase/analytics')]);
    if (!mayCollectAnalytics() || !(await sdk.isSupported()) || !mayCollectAnalytics()) return null;
    const base = new URL(import.meta.env.BASE_URL, location.href);
    Object.assign(window, { [`ga-disable-${firebaseConfig.measurementId}`]: false });
    sdk.setConsent({ analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
    sdk.setDefaultEventParameters({ page_location: base.href, page_referrer: '', page_title: 'TRViS Web' });
    const instance = sdk.initializeAnalytics(app.getFirebaseApp(), { config: {
      send_page_view: false, page_location: base.href, page_referrer: '', page_title: 'TRViS Web',
      ignore_referrer: true, allow_google_signals: false, allow_ad_personalization_signals: false,
      cookie_prefix: 'trvis', cookie_expires: 60 * 60 * 24 * 28,
    } });
    runtime = { sdk, instance };
    return runtime;
  })().catch(() => null);
  return initializing;
}
async function syncAnalytics() {
  if (!mayCollectAnalytics()) {
    stopAnalytics();
    if (wasAllowed) reloadAfterConsentChange();
    wasAllowed = false;
    return;
  }
  wasAllowed = true;
  const current = await prepareAnalytics();
  if (!current || !mayCollectAnalytics() || lastSent === screen) return;
  lastSent = screen;
  const base = new URL(import.meta.env.BASE_URL, location.href);
  current.sdk.logEvent(current.instance, 'page_view', {
    page_title: `TRViS Web: ${screen}`, page_path: `${base.pathname}${screen}`,
    page_location: `${base.href}#/${screen}`, page_referrer: '',
  });
}
export function trackScreen(next: AnalyticsScreen) { screen = next; void syncAnalytics(); }
export function useAnalyticsTracking(route: string, privacyAccepted: boolean) {
  useEffect(() => {
    const sync = () => { void syncAnalytics(); };
    const events = [analyticsConsentEvent, privacyConsentEvent, 'storage', 'pageshow'];
    for (const event of events) window.addEventListener(event, sync);
    sync();
    return () => { for (const event of events) window.removeEventListener(event, sync); };
  }, []);
  useEffect(() => { trackScreen(!privacyAccepted || route === '/start' ? 'start' : route === '/settings' ? 'settings' : 'timetable'); }, [route, privacyAccepted]);
}
