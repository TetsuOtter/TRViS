import { useEffect, useRef, useState } from 'react';
import type { WorkGroup } from '@trvis/core';
import { ConnectServerDialog } from './ConnectServerDialog';
import { ScanQrDialog } from './ScanQrDialog';
import { loadFromServer } from './loadFromServer';
import { readTimetableSource, saveTimetableSource, parseTimetableSource, clearTimetableSource, type TimetableSource } from './timetableSource';
import { ThirdPartyLicensesDialog } from './ThirdPartyLicensesDialog';
import { PrivacyPolicyDialog } from './PrivacyPolicyDialog';
import { materialIcons } from './materialIcons';
import { appHref, navigateApp } from './routes';
import './start-home.css';
import { hasPrivacyConsent, savePrivacyConsent } from './privacyConsent';

type Modal = 'server' | 'scan' | 'privacy' | 'licenses' | null;

export function StartHomePage({ onPrivacyAccepted }: { onPrivacyAccepted?: () => void } = {}) {
  const [mode, setMode] = useState<'start' | 'home'>('start');
  const [modal, setModal] = useState<Modal>(null);
  const [groups, setGroups] = useState<WorkGroup[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [selectedWorkId, setSelectedWorkId] = useState('');
  const [privacyAccepted, setPrivacyAccepted] = useState(hasPrivacyConsent);
  const [sourceName, setSourceName] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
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
    const source = readTimetableSource();
    if (source && privacyAccepted) showSource({ ...source, autoOpen: false }, true);
  }, []);
  function showSource(source: TimetableSource, restore = false) {
    saveTimetableSource(source);
    setGroups(source.groups); setSourceName(source.name); setServerIcon(source.icon ? source.icon.startsWith('data:') ? source.icon : `data:image/png;base64,${source.icon}` : null);
    const group = restore ? source.groups.find(item => item.Id === sessionStorage.getItem('trvis-selected-group')) ?? (source.groups.length === 1 ? source.groups[0] : undefined) : source.groups.length === 1 ? source.groups[0] : undefined;
    const work = group && (restore ? group.Works.find(item => item.Id === sessionStorage.getItem('trvis-selected-work')) ?? group.Works[0] : group.Works[0]);
    if (!restore) for (const key of ['trvis-selected-group', 'trvis-selected-work', 'trvis-selected-train']) sessionStorage.removeItem(key);
    setSelectedGroupId(group?.Id ?? ''); setSelectedWorkId(work?.Id ?? ''); setMode('home'); setError('');
    if (source.autoOpen) {
      const group = source.groups[0]; const work = group?.Works[0];
      if (group && work) {
        sessionStorage.setItem('trvis-selected-group', group.Id); sessionStorage.setItem('trvis-selected-work', work.Id);
        navigateApp('/');
      }
    }
  }
  async function startDemo() {
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}sample_data.json`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      showSource(parseTimetableSource(await response.text(), english ? 'Demo data' : 'デモデータ'));
    } catch (cause) { setError(String(cause)); }
  }
  async function scanAccepted(value: string) {
    setModal(null); setBusy(true); setError('');
    try {
      const source = await loadFromServer(value, english, true, new AbortController().signal);
      if (source) showSource(source);
    } catch (cause) { setError(String(cause)); }
    finally { setBusy(false); }
  }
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
    <header className="start-home-bar">{privacyAccepted && <button type="button" className="start-home-menu start-home-material" aria-label={english ? 'Menu' : 'メニュー'} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{materialIcons.shellMenu}</button>}TRViS</header>
    {privacyAccepted && menuOpen && <nav className="start-home-navigation"><a href={appHref('/settings')} onClick={event => { event.preventDefault(); navigateApp('/settings'); }}>{english ? 'Settings' : '設定'}</a>{groups.length > 0 && <><a href={appHref('/')} onClick={event => { event.preventDefault(); navigateApp('/'); }}>{english ? 'Timetable' : '時刻表'}</a><button type="button" onClick={() => { clearTimetableSource(); setGroups([]); setMode('start'); setMenuOpen(false); }}>{english ? 'Close timetable' : '時刻表を閉じる'}</button></>}</nav>}
    <section className="start-home-hero" aria-label="TRViS">
      <img src={`${import.meta.env.BASE_URL}appiconfg.png`} alt="" />
      <strong>TRViS</strong>
    </section>
    {mode === 'start' && <div className="start-home-actions">
      <div className="start-home-primary-slot"><div className="start-home-main-actions">
        <button type="button" className="server" aria-label={words.server} onClick={() => setModal('server')}><span className="start-home-material">{materialIcons.server}</span><span>{words.server}</span></button>
        <button type="button" className="scan" aria-label={words.scan} onClick={() => setModal('scan')}><span className="start-home-material">{materialIcons.scan}</span><span>{words.scan}</span></button>
        <button type="button" className="file" aria-label={words.file} onClick={() => fileInput.current?.click()}><span className="start-home-material">{materialIcons.file}</span><span>{words.file}</span></button>
      </div>{!privacyAccepted && <button type="button" className="start-home-privacy-banner" onClick={() => setModal('privacy')}><span className="start-home-material warning">{materialIcons.warning}</span><span className="start-home-privacy-copy"><strong>{english ? 'Privacy policy consent required' : 'プライバシーポリシーへの同意が必要です'}</strong><small>{english ? 'To use the app, please review and accept the privacy policy.' : 'アプリを使用するには、プライバシーポリシーをご確認のうえ同意してください。'}</small></span><span className="start-home-material chevron">{materialIcons.chevron}</span></button>}</div>
      <button type="button" className="start-home-demo" disabled={!privacyAccepted} onClick={() => void startDemo()}>{words.demo}</button>
    </div>}
    {mode === 'home' && <div className="start-home-loaded">
      <div className="start-home-source">{serverIcon ? <img className="start-home-source-icon" src={serverIcon} alt="" /> : <span className="start-home-flask start-home-material" aria-hidden="true">{materialIcons.demo}</span>}<span>{sourceName}</span></div>
      <div className={`start-home-groups ${selectedGroup ? 'picked' : ''}`}><h2>Work Group</h2>{selectedGroup ? <button type="button" className="start-home-selection-chip" aria-label={english ? 'Change Work Group' : 'Work Groupを変更'} onClick={() => { setSelectedGroupId(''); setSelectedWorkId(''); }}><span aria-hidden="true">✓</span><strong>{selectedGroup.Name}</strong><small>{english ? 'Change' : '変更'}</small></button> : <div className="start-home-group-list">{groups.map(group => <button type="button" key={group.Id} onClick={() => { setSelectedGroupId(group.Id); setSelectedWorkId(group.Works.length === 1 ? group.Works[0].Id : ''); }}><span>{group.Name}</span><small>{english ? 'Works' : 'Work 数'}: {group.Works.length}</small></button>)}</div>}</div>
      <div className={`start-home-works ${selectedGroup && !selectedWorkId ? 'choosing' : ''}`}><h2>Work</h2>{selectedGroup && (selectedWorkId ? <button type="button" className="start-home-selection-chip" aria-label={english ? 'Change Work' : 'Workを変更'} onClick={() => setSelectedWorkId('')}><span aria-hidden="true">✓</span><strong>{selectedGroup.Works.find(work => work.Id === selectedWorkId)?.Name}</strong><small>{english ? 'Change' : '変更'}</small></button> : <div className="start-home-work-list">{selectedGroup.Works.map(work => <button type="button" key={work.Id} onClick={() => setSelectedWorkId(work.Id)}><span>{work.Name}</span><small>{work.AffectDate && `${english ? 'Date' : '行路施行日'}: ${work.AffectDate.replace(/^(\d{4})(\d{2})(\d{2})$/, '$1/$2/$3')} · `}{english ? 'Trains' : '列車数'}: {work.Trains.length}</small></button>)}</div>)}<div className="start-home-work-actions"><button type="button" onClick={() => { clearTimetableSource(); setGroups([]); setMode('start'); }}>{english ? 'Close' : '閉じる'}</button><button type="button" disabled={!selectedGroup || !selectedWorkId} onClick={() => {
        if (!selectedGroup || !selectedWorkId) return;
        sessionStorage.setItem('trvis-selected-group', selectedGroup.Id);
        sessionStorage.setItem('trvis-selected-work', selectedWorkId);
        navigateApp('/');
      }}>{english ? 'Open' : '開く'}</button></div></div>
    </div>}
    <footer className="start-home-links">
      <button type="button" onClick={() => setModal('privacy')}>{words.privacy}</button><span>·</span>
      <button type="button" onClick={() => setModal('licenses')}>{words.licenses}</button>
    </footer>
    <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={async event => {
      const file = event.target.files?.[0];
      if (file && privacyAccepted) {
        try { showSource(parseTimetableSource(await file.text(), file.name)); } catch (cause) { setError(String(cause)); }
        event.target.value = '';
      }
    }} />
    {modal === 'server' && privacyAccepted && <ConnectServerDialog english={english} onClose={() => setModal(null)} onLoaded={source => { setModal(null); showSource(source); }} />}
    {modal === 'scan' && privacyAccepted && <ScanQrDialog english={english} onClose={() => setModal(null)} onAccepted={value => void scanAccepted(value)} />}
    {busy && <p className="start-home-status" role="status">{english ? 'Loading…' : '読み込み中…'}</p>}
    {error && <p className="start-home-error" role="alert">{error}<button type="button" aria-label={words.close} onClick={() => setError('')}>×</button></p>}
    {modal === 'licenses' && <ThirdPartyLicensesDialog english={english} onClose={() => setModal(null)} />}
    {modal === 'privacy' && <PrivacyPolicyDialog english={english} accepted={privacyAccepted} onClose={() => setModal(null)} onAgree={() => { savePrivacyConsent(); setPrivacyAccepted(true); setModal(null); onPrivacyAccepted?.(); }} />}
  </div>;
}
