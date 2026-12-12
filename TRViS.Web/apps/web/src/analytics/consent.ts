import { hasPrivacyConsent, reloadAfterConsentChange } from '../privacyConsent';
import { analyticsCopy } from './copy';
// Never reuse the old placeholder toggle as permission for real Analytics traffic.
export const analyticsConsentKey = 'trvis-analytics-consent-2026-12-v1';
export const analyticsConsentEvent = 'trvis:analytics-consent';
export function hasAnalyticsConsent(): boolean {
  return localStorage.getItem(analyticsConsentKey) === 'granted';
}
export function mayCollectAnalytics(): boolean { return hasPrivacyConsent() && hasAnalyticsConsent(); }
export function saveAnalyticsConsent(granted: boolean): void {
  localStorage.setItem(analyticsConsentKey, granted ? 'granted' : 'denied');
  localStorage.removeItem('trvis-analytics-enabled');
  window.dispatchEvent(new Event(analyticsConsentEvent));
}
export function applyAnalyticsConsent(granted: boolean, english: boolean): boolean {
  const withdrawing = !granted && hasAnalyticsConsent() && hasPrivacyConsent();
  if (withdrawing && !window.confirm(analyticsCopy(english).stopConfirm)) return false;
  saveAnalyticsConsent(granted);
  if (withdrawing) reloadAfterConsentChange();
  return true;
}
