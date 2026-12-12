import { useEffect, useState } from 'react';
import { analyticsConsentEvent, applyAnalyticsConsent, hasAnalyticsConsent, saveAnalyticsConsent } from './consent';
import { analyticsCopy } from './copy';
import { clearPrivacyConsent, reloadAfterConsentChange } from '../privacyConsent';
export function AnalyticsPreferences() {
  const english = navigator.language.toLowerCase().startsWith('en');
  const words = analyticsCopy(english);
  const [allowed, setAllowed] = useState(hasAnalyticsConsent);
  useEffect(() => {
    const update = () => setAllowed(hasAnalyticsConsent());
    window.addEventListener('storage', update);
    window.addEventListener(analyticsConsentEvent, update);
    return () => { window.removeEventListener('storage', update); window.removeEventListener(analyticsConsentEvent, update); };
  }, []);
  return <div className="analytics-preferences" lang={english ? 'en' : 'ja'}><label>{words.permission}<input type="checkbox" checked={allowed} onChange={event => applyAnalyticsConsent(event.target.checked, english)} /></label><small>{words.details}</small><button type="button" className="withdraw-privacy-consent" onClick={() => {
    if (!window.confirm(words.withdrawConfirm)) return;
    clearPrivacyConsent();
    saveAnalyticsConsent(false);
    reloadAfterConsentChange();
  }}>{words.withdraw}</button></div>;
}
