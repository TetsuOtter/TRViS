import { useEffect, useState } from 'react';
import { materialIcons } from './materialIcons';
import './privacy-policy.css';

function PolicyContent({ source }: { source: string }) {
  return <>{source.split(/\n\s*\n/).map((block, index) => {
    if (block.startsWith('# ')) return <h1 key={index}>{block.slice(2)}</h1>;
    if (block.startsWith('## ')) return <h2 key={index}>{block.slice(3)}</h2>;
    if (block.startsWith('### ')) return <h3 key={index}>{block.slice(4)}</h3>;
    if (block.startsWith('https://')) return <p key={index}><a href={block.trim()} target="_blank" rel="noopener noreferrer">{block.trim()}</a></p>;
    return <p key={index}>{block.replaceAll('`', '')}</p>;
  })}</>;
}

export function PrivacyPolicyDialog({ english, onAgree, onClose }: { english: boolean; accepted: boolean; onAgree: () => void; onClose: () => void }) {
  const [policy, setPolicy] = useState('');
  const [analytics, setAnalytics] = useState(() => localStorage.getItem('trvis-analytics-enabled') === 'yes');
  useEffect(() => { fetch(`${import.meta.env.BASE_URL}PrivacyPolicy.md`).then(response => response.text()).then(setPolicy).catch(() => {}); }, []);
  const words = english ? {
    title: 'About log collection', desc: 'To improve app quality, TRViS collects app crash and error information.\nIt also collects some information based on the privacy policy to study app usage.\nThis information is collected primarily using Firebase.\nIf you refuse this data collection, you may not be able to use this app.',
    required: 'Sending crash/error logs is required, but you can enable/disable the following features.', analytics: 'Allow usage data collection', restore: 'Restore saved values', save: 'Agree and save',
  } : {
    title: 'ログ収集のお知らせ', desc: 'TRViSでは、アプリの品質向上のため、アプリのクラッシュやエラー情報を収集します。\nまた、アプリの使用状況を調査するため、プライバシーポリシーに基づき、一部の情報を収集します。\nこれらの情報は、主にFirebaseを用いて収集します。\nこれらの情報収集を拒否される場合、本アプリを使用できない場合があります。',
    required: 'クラッシュ/エラーログの送信は必須ですが、\n以下の機能については有効/無効を選択できます。', analytics: '使用状況の収集を許可する', restore: '保存値を復元', save: '同意して保存',
  };
  return <div className={`privacy-policy-dialog ${english ? 'english' : 'japanese'}`} role="dialog" aria-modal="true" aria-label={words.title}>
    <header><strong>{words.title}</strong><button type="button" className="web-material-icon" aria-label={english ? 'Close' : '閉じる'} onClick={onClose}>{materialIcons.close}</button></header>
    <p className="privacy-desc">{words.desc}</p>
    <div className="privacy-document"><PolicyContent source={policy} /></div>
    <div className="privacy-settings"><p>{words.required}</p><label>{words.analytics}<input type="checkbox" checked={analytics} onChange={event => setAnalytics(event.target.checked)} /><span /></label><div className="privacy-actions"><button type="button" onClick={() => setAnalytics(localStorage.getItem('trvis-analytics-enabled') === 'yes')}>{words.restore}</button><button type="button" onClick={() => { localStorage.setItem('trvis-analytics-enabled', analytics ? 'yes' : 'no'); onAgree(); }}>{words.save}</button></div></div>
  </div>;
}
