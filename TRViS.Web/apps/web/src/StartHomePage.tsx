import { useEffect, useRef, useState } from 'react';
import { parseTimetableJson } from '@trvis/core';
import type { WorkGroup } from '@trvis/core';
import { ConnectServerDialog } from './ConnectServerDialog';
import { SelectFileDialog } from './SelectFileDialog';
import { ThirdPartyLicensesDialog } from './ThirdPartyLicensesDialog';
import { PrivacyPolicyDialog } from './PrivacyPolicyDialog';
import { materialIcons } from './materialIcons';
import { appHref } from './routes';
import './start-home.css';

type Modal = 'server' | 'file' | 'privacy' | 'licenses' | null;

export function StartHomePage() {
  const [mode, setMode] = useState<'start' | 'home'>('start');
  const [modal, setModal] = useState<Modal>(null);
  const [groups, setGroups] = useState<WorkGroup[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [privacyAccepted, setPrivacyAccepted] = useState(() => localStorage.getItem('trvis-privacy-accepted') === 'yes' && new URLSearchParams(location.search).get('privacy') !== 'unagreed');
  const [serverIcon, setServerIcon] = useState<string | null>(null);
  const [theme] = useState(() => localStorage.getItem('trvis-theme') || 'system');
  const fileInput = useRef<HTMLInputElement>(null);
  const english = navigator.language.toLowerCase().startsWith('en');

  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => { document.documentElement.dataset.theme = theme === 'dark' || (theme === 'system' && media.matches) ? 'dark' : 'light'; };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [theme]);
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}sample_data.json`).then(response => response.text()).then(value => setGroups(parseTimetableJson(value))).catch(() => {});
  }, []);
  useEffect(() => {
    const updateIcon = (event: Event) => setServerIcon((event as CustomEvent<string>).detail);
    window.addEventListener('trvis:server-icon', updateIcon);
    return () => window.removeEventListener('trvis:server-icon', updateIcon);
  }, []);

  const words = english ? {
    server: 'Load from Server', scan: 'Scan', file: 'Select File', demo: 'Start with demo data',
    privacy: 'Privacy Policy', licenses: 'Third Party Licenses', close: 'Close', connect: 'Connect',
  } : {
    server: 'サーバーから読み込み', scan: 'スキャン', file: 'ファイルを選択', demo: 'デモデータで開始',
    privacy: 'プライバシーポリシー', licenses: 'サードパーティライセンス', close: '閉じる', connect: '接続',
  };
  const selectedGroup = groups.find(group => group.Id === selectedGroupId);

  return <div className={`start-home ${mode}`}>
    <header className="start-home-bar">{mode === 'home' && <button type="button" className="start-home-menu start-home-material" aria-label="メニュー">{materialIcons.shellMenu}</button>}TRViS</header>
    <section className="start-home-hero" aria-label="TRViS">
      <img src={`${import.meta.env.BASE_URL}appiconfg.png`} alt="" />
      <strong>TRViS</strong>
    </section>
    {mode === 'start' && <div className="start-home-actions">
      <div className="start-home-primary-slot"><div className="start-home-main-actions">
        <button type="button" className="server" onClick={() => setModal('server')}><span className="start-home-material">{materialIcons.server}</span><span>{words.server}</span></button>
        <button type="button" className="scan" aria-label={words.scan} onClick={() => setModal('file')}><span className="start-home-material">{materialIcons.scan}</span><span>{words.scan}</span></button>
        <button type="button" className="file" onClick={() => setModal('file')}><span className="start-home-material">{materialIcons.file}</span><span>{words.file}</span></button>
      </div>{!privacyAccepted && <button type="button" className="start-home-privacy-banner" onClick={() => setModal('privacy')}><span className="start-home-material warning">{materialIcons.warning}</span><span className="start-home-privacy-copy"><strong>{english ? 'Privacy policy consent required' : 'プライバシーポリシーへの同意が必要です'}</strong><small>{english ? 'To use the app, please review and accept the privacy policy.' : 'アプリを使用するには、プライバシーポリシーをご確認のうえ同意してください。'}</small></span><span className="start-home-material chevron">{materialIcons.chevron}</span></button>}</div>
      <button type="button" className="start-home-demo" disabled={!privacyAccepted} onClick={() => setMode('home')}>{words.demo}</button>
    </div>}
    {mode === 'home' && <div className="start-home-loaded">
      <div className="start-home-source">{serverIcon ? <img className="start-home-source-icon" src={serverIcon} alt="" /> : <span className="start-home-flask start-home-material" aria-hidden="true">{materialIcons.demo}</span>}<span>{english ? 'Demo data' : 'デモデータ'}</span></div>
      <div className="start-home-groups"><h2>Work Group</h2><div className="start-home-group-list">{groups.map(group => <button type="button" key={group.Id} className={selectedGroupId === group.Id ? 'selected' : ''} onClick={() => setSelectedGroupId(group.Id)}><span>{group.Name}</span><small>{english ? 'Works' : 'Work 数'}: {group.Works.length}</small></button>)}</div></div>
      <div className="start-home-works"><h2>Work</h2><div className="start-home-work-actions"><button type="button" onClick={() => setMode('start')}>{english ? 'Close' : '閉じる'}</button><button type="button" onClick={() => { if (selectedGroup) window.location.href = appHref('/'); }}>{english ? 'Open' : '開く'}</button></div></div>
    </div>}
    <footer className="start-home-links">
      <button type="button" onClick={() => setModal('privacy')}>{words.privacy}</button><span>·</span>
      <button type="button" onClick={() => setModal('licenses')}>{words.licenses}</button>
    </footer>
    <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={async event => {
      const file = event.target.files?.[0];
      if (file) { sessionStorage.setItem('trvis-upload', await file.text()); sessionStorage.setItem('trvis-upload-name', file.name); window.location.href = appHref('/'); }
    }} />
    {modal === 'server' && <ConnectServerDialog english={english} onClose={() => setModal(null)} />}
    {modal === 'file' && <SelectFileDialog english={english} onClose={() => setModal(null)} onPickFile={() => fileInput.current?.click()} />}
    {modal === 'licenses' && <ThirdPartyLicensesDialog english={english} onClose={() => setModal(null)} />}
    {modal === 'privacy' && <PrivacyPolicyDialog english={english} accepted={privacyAccepted} onClose={() => setModal(null)} onAgree={() => { localStorage.setItem('trvis-privacy-accepted', 'yes'); setPrivacyAccepted(true); setModal(null); }} />}
  </div>;
}
