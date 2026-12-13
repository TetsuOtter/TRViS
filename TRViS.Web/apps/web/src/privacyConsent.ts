export const privacyVersion = '2026-12-crashlytics-v1';
export const privacyConsentEvent = 'trvis:privacy-consent';
export function hasPrivacyConsent(): boolean {
  return localStorage.getItem('trvis-privacy-accepted') === 'yes'
    && localStorage.getItem('trvis-privacy-version') === privacyVersion;
}
export function savePrivacyConsent(): void {
  localStorage.setItem('trvis-privacy-accepted', 'yes');
  localStorage.setItem('trvis-privacy-version', privacyVersion);
  window.dispatchEvent(new Event(privacyConsentEvent));
}
export function clearPrivacyConsent(): void {
  localStorage.removeItem('trvis-privacy-accepted');
  localStorage.removeItem('trvis-privacy-version');
  window.dispatchEvent(new Event(privacyConsentEvent));
}
let reloading = false;
export function reloadAfterConsentChange(): void {
  if (reloading) return;
  reloading = true;
  location.reload();
}
