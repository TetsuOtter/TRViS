import { useEffect, useState } from 'react';
import { Icon } from '@trvis/dtac';
import './privacy-policy.css';
import { applyAnalyticsConsent, hasAnalyticsConsent, saveAnalyticsConsent } from './analytics/consent';
import { clearPrivacyConsent, reloadAfterConsentChange } from './privacyConsent';
import { analyticsCopy } from './analytics/copy';

function PolicyContent({ source }: { source: string }) {
  return <>{source.split(/\n\s*\n/).map((block, index) => {
    if (block.startsWith('# ')) return <h1 key={index}>{block.slice(2)}</h1>;
    if (block.startsWith('## ')) return <h2 key={index}>{block.slice(3)}</h2>;
    if (block.startsWith('### ')) return <h3 key={index}>{block.slice(4)}</h3>;
    if (block.startsWith('https://')) return <p key={index}><a href={block.trim()} target="_blank" rel="noopener noreferrer">{block.trim()}</a></p>;
    return <p key={index}>{block.replaceAll('`', '')}</p>;
  })}</>;
}

export function PrivacyPolicyDialog({ english, accepted, onAgree, onClose }: { english: boolean; accepted: boolean; onAgree: () => void; onClose: () => void }) {
  const [policy, setPolicy] = useState('');
  const [error, setError] = useState(false);
  const [analytics, setAnalytics] = useState(hasAnalyticsConsent);
  const analyticsWords = analyticsCopy(english);
  const words = english ? {
    title: 'Privacy Policy', close: 'Close',
    description: 'Crash reports are sent with Firebase Crashlytics to improve stability.',
    optional: 'Usage data collection with Google Analytics is optional. You can use the app without allowing it.',
    loading: 'Loading…', error: 'Could not load the privacy policy. Please reload the page.', agree: 'Agree and save',
  } : {
    title: 'プライバシーポリシー', close: '閉じる',
    description: '不具合の解析と安定性向上のため、Firebase Crashlyticsでクラッシュレポートを送信します。',
    optional: 'Google Analyticsによる利用状況の収集は任意です。許可しなくても利用できます。',
    loading: '読み込み中…', error: 'ポリシーを読み込めませんでした。ページを再読み込みしてください。', agree: '同意して保存',
  };
  useEffect(() => {
    let active = true;
    fetch(`${import.meta.env.BASE_URL}PrivacyPolicy.md`).then(response => {
      if (!response.ok) throw new Error('Policy request failed');
      return response.text();
    }).then(value => { if (active) setPolicy(value); }).catch(() => {
      if (active) setError(true);
    });
    return () => { active = false; };
  }, []);
  return <div className={`privacy-policy-dialog ${english ? 'english' : 'japanese'}`} lang={english ? 'en' : 'ja'} role="dialog" aria-modal="true" aria-label={words.title}>
    <header><strong>{words.title}</strong><button type="button" className="web-material-icon" aria-label={words.close} onClick={onClose}><Icon name="close" /></button></header>
    <p className="privacy-desc">{words.description}<br />{words.optional}</p>
    <div className="privacy-document" lang="ja">{error ? <p role="alert" lang={english ? 'en' : 'ja'}>{words.error}</p> : policy ? <PolicyContent source={policy} /> : <p role="status" lang={english ? 'en' : 'ja'}>{words.loading}</p>}</div>
    <div className="privacy-settings"><label>{analyticsWords.permission}<input type="checkbox" checked={analytics} onChange={event => setAnalytics(event.target.checked)} /><span /></label><p>{analyticsWords.change}</p><div className="privacy-actions"><button type="button" disabled={!policy || error} onClick={() => { if (applyAnalyticsConsent(analytics, english)) onAgree(); else setAnalytics(hasAnalyticsConsent()); }}>{words.agree}</button></div>{accepted && <button type="button" className="withdraw-privacy-consent" onClick={() => {
      if (!window.confirm(analyticsWords.withdrawConfirm)) return;
      clearPrivacyConsent(); saveAnalyticsConsent(false); reloadAfterConsentChange();
    }}>{analyticsWords.withdraw}</button>}</div>
  </div>;
}
