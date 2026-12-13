import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { detectStation, detectStationByDistance, parseTimetableJson, plainText, trainLabel, trainRouteSummary } from '@trvis/core';
import type { WorkGroup } from '@trvis/core';
import { TimetableViewer } from '@trvis/dtac';
import '@trvis/dtac/styles.css';
import './styles.css';
import { useExternalData, useGps } from './useExternalData';
import { StartHomePage } from './StartHomePage';
import { HorizontalAppPage } from './HorizontalAppPage';
import { SettingsPage } from './SettingsPage';
import { NotificationOverlay, sampleNotice, type Notice } from './NotificationOverlay';
import { appHref, currentAppRoute, navigateApp } from './routes';
import { QuickSwitch } from './QuickSwitch';
import { trackScreen, useAnalyticsTracking } from './analytics/tracking';
import { hasPrivacyConsent, privacyConsentEvent, reloadAfterConsentChange } from './privacyConsent';
import { useCrashReporting } from './crashlytics/reporting';
import { readTimetableSource, saveTimetableSource } from './timetableSource';

function App() {
  const [groups, setGroups] = useState<WorkGroup[]>([]);
  const [sourceName, setSourceName] = useState('未読込');
  const [groupId, setGroupId] = useState('');
  const [workId, setWorkId] = useState('');
  const [trainId, setTrainId] = useState('');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [theme, setTheme] = useState(() => localStorage.getItem('trvis-theme') || 'system');
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches);
  const [watermarkVisible, setWatermarkVisible] = useState(true);
  const [serverUrl, setServerUrl] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [quickSwitchOpen, setQuickSwitchOpen] = useState(false);
  const [operationActive, setOperationActive] = useState(false);
  const [clockNow, setClockNow] = useState(() => new Date());
  const [horizontalOpen, setHorizontalOpen] = useState(false);
  useEffect(() => trackScreen(horizontalOpen ? 'horizontal' : 'timetable'), [horizontalOpen]);
  const [notice, setNotice] = useState<Notice | null>(() => new URLSearchParams(location.search).has('seedNotification') ? sampleNotice : null);
  const fileInput = useRef<HTMLInputElement>(null);
  const initialSource = readTimetableSource();
  const initialUpload = useRef({ value: sessionStorage.getItem('trvis-upload') || initialSource?.groups, name: sessionStorage.getItem('trvis-upload-name') || initialSource?.name });

  function load(value: unknown, name: string, resetConnection = false) {
    try {
      const parsed = parseTimetableJson(value);
      if (!parsed.length) throw new Error('仕業グループがありません');
      const requestedGroup = new URLSearchParams(location.search).has('seedHakoDiagram')
        ? parsed.find(item => item.Id === 'hako-diagram-test')
        : undefined;
      const initialGroup = sessionStorage.getItem('trvis-selected-group');
      const initialWork = sessionStorage.getItem('trvis-selected-work');
      const firstGroup = requestedGroup ?? parsed.find(item => item.Id === initialGroup) ?? parsed[0];
      const firstWork = requestedGroup?.Works.find(item => item.Id === 'hako-diagram-7stations') ?? firstGroup.Works.find(item => item.Id === initialWork) ?? firstGroup.Works[0];
      if (new URLSearchParams(location.search).has('seedHorizontal') && firstWork) {
        firstWork.HasETrainTimetable = true;
        firstWork.ETrainTimetableContentType = 2;
        firstWork.ETrainTimetableContent = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR7sAAAAASUVORK5CYII=';
      }
      saveTimetableSource({ ...readTimetableSource(), groups: parsed, name, endpoint: resetConnection ? undefined : readTimetableSource()?.endpoint });
      if (resetConnection) sync.disconnect();
      setGroups(parsed);
      setSourceName(name);
      setGroupId(firstGroup.Id);
      setWorkId(firstWork?.Id ?? '');
      setTrainId((new URLSearchParams(location.search).has('seedNotification') ? firstWork?.Trains.find(item => item.TrainNumber === '文字9094') : undefined)?.Id ?? firstWork?.Trains[0]?.Id ?? '');
      setQuery('');
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'ファイルを読み込めませんでした');
    }
  }

  async function loadSample() {
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}sample_data.json`);
      if (!response.ok) throw new Error('サンプルデータを取得できませんでした');
      load(await response.text(), 'サンプルデータ', true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'サンプルデータを取得できませんでした');
    }
  }

  useEffect(() => {
    const uploaded = initialUpload.current.value;
    if (uploaded) {
      load(uploaded, initialUpload.current.name || 'JSONファイル');
      sessionStorage.removeItem('trvis-upload');
      sessionStorage.removeItem('trvis-upload-name');
    }
  }, []);
  const darkTheme = theme === 'dark' || (theme === 'system' && systemDark);
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = darkTheme ? 'dark' : 'light';
    localStorage.setItem('trvis-theme', theme);
  }, [theme, darkTheme]);
  useEffect(() => { document.documentElement.dataset.watermark = watermarkVisible ? 'on' : 'off'; }, [watermarkVisible]);
  useEffect(() => { const timer = window.setInterval(() => setClockNow(new Date()), 1_000); return () => window.clearInterval(timer); }, []);

  const group = groups.find(item => item.Id === groupId);
  const work = group?.Works.find(item => item.Id === workId);
  const train = work?.Trains.find(item => item.Id === trainId);
  const filteredTrains = useMemo(() => work?.Trains.filter(item => `${trainLabel(item)} ${item.Destination ?? ''} ${trainRouteSummary(item)}`.toLocaleLowerCase().includes(query.toLocaleLowerCase())) ?? [], [work, query]);
  const trainIndex = work?.Trains.findIndex(item => item.Id === trainId) ?? -1;
  const sync = useExternalData(groups, { groupId, workId, trainId }, received => {
    saveTimetableSource({ ...readTimetableSource(), groups: received, name: '通信サーバー', endpoint: sync.endpoint || readTimetableSource()?.endpoint });
    setGroups(received);
    setSourceName('通信サーバー');
    const nextGroup = received.find(item => item.Id === groupId) ?? received[0];
    const nextWork = nextGroup?.Works.find(item => item.Id === workId) ?? nextGroup?.Works[0];
    const nextTrain = nextWork?.Trains.find(item => item.Id === trainId) ?? nextWork?.Trains[0];
    setGroupId(nextGroup?.Id ?? '');
    setWorkId(nextWork?.Id ?? '');
    setTrainId(nextTrain?.Id ?? '');
  }, selected => {
    if (selected.groupId) setGroupId(selected.groupId);
    if (selected.workId) setWorkId(selected.workId);
    if (selected.trainId) setTrainId(selected.trainId);
  }, setNotice);
  useEffect(() => {
    const endpoint = sessionStorage.getItem('trvis-server-url') || readTimetableSource()?.endpoint;
    if (endpoint) { setServerUrl(endpoint); sync.connect(endpoint); sessionStorage.removeItem('trvis-server-url'); }
  }, []);
  const gps = useGps();
  const currentRow = train && sync.synced?.locationM != null
    ? detectStationByDistance(train.TimetableRows, sync.synced.locationM)
    : train && sync.synced?.latitude != null && sync.synced.longitude != null
      ? detectStation(train.TimetableRows, { latitude: sync.synced.latitude, longitude: sync.synced.longitude, accuracy: sync.synced.accuracyM ?? undefined })?.row
      : train && gps.position ? detectStation(train.TimetableRows, { latitude: gps.position.coords.latitude, longitude: gps.position.coords.longitude, accuracy: gps.position.coords.accuracy })?.row : null;

  function selectGroup(id: string) {
    const nextGroup = groups.find(item => item.Id === id);
    const nextWork = nextGroup?.Works[0];
    setGroupId(id);
    setWorkId(nextWork?.Id ?? '');
    setTrainId(nextWork?.Trains[0]?.Id ?? '');
    setQuery('');
  }

  function selectWork(id: string) {
    const nextWork = group?.Works.find(item => item.Id === id);
    setWorkId(id);
    setTrainId(nextWork?.Trains[0]?.Id ?? '');
    setQuery('');
  }

  async function selectFile(file?: File) {
    if (!file) return;
    try { load(await file.text(), file.name, true); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'ファイルを読み込めませんでした'); }
    if (fileInput.current) fileInput.current.value = '';
  }

  const showingHorizontal = horizontalOpen && Boolean(train && work && group);
  return <><div className="app-shell" hidden={showingHorizontal}>
    <header className="app-header">
      <button className="tablet-menu app-header-material" type="button" aria-label="メニュー" onClick={() => setMenuOpen(!menuOpen)}>{'\ue241'}</button>
      <div className="brand"><img src={`${import.meta.env.BASE_URL}appicon.svg`} alt="" width="36" height="36" /><span>TRViS</span><small>Web</small></div>
      <button type="button" className="tablet-title" aria-label="QuickSwitch" onClick={() => setQuickSwitchOpen(true)}>{work?.Name ?? 'TRViS'}</button>
      <time className="phone-clock" dateTime={clockNow.toISOString()}>{new URLSearchParams(window.location.search).get('testClock') ?? clockNow.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}</time>
      <div className="header-actions">
        <button className="app-icon-button" type="button" aria-label="背景アイコンを切り替える" title="背景アイコンを切り替える" onClick={() => {
          if (!darkTheme && watermarkVisible) { setError('ライトモードでは背景アイコンを非表示にできません。'); return; }
          setWatermarkVisible(!watermarkVisible);
        }}><img src={`${import.meta.env.BASE_URL}appiconfg.png`} alt="" /></button>
        <button className="icon-button theme-button" type="button" aria-label="外観を切り替える" title="外観を切り替える" onClick={() => setTheme(darkTheme ? 'light' : 'dark')}><span className="app-header-material">{darkTheme ? '\ue518' : '\ue51c'}</span><small>{darkTheme ? '明' : '暗'}</small></button>
        <button className="button primary" type="button" onClick={() => fileInput.current?.click()}>JSONを開く</button>
        <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={event => void selectFile(event.target.files?.[0])} />
      </div>
    </header>
    <div className={`connection-bar ${menuOpen ? 'menu-open' : ''}`}>
      {menuOpen && <a className="settings-link" href={appHref('/settings')} onClick={event => { event.preventDefault(); navigateApp('/settings'); }}>設定</a>}
      <form className="connect-form" onSubmit={event => { event.preventDefault(); sync.connect(serverUrl); }}>
        <label htmlFor="server-url">同期サーバー</label>
        <input id="server-url" type="url" placeholder="https://… または wss://…" value={serverUrl} onChange={event => setServerUrl(event.target.value)} />
        {sync.endpoint ? <button type="button" onClick={sync.disconnect}>切断</button> : <button type="submit">接続</button>}
      </form>
      <span className={`connection-status ${sync.connection}`} role="status">● {sync.connection === 'connected' ? '接続中' : sync.connection === 'connecting' ? '接続待機' : sync.connection === 'error' ? '再接続待ち' : '未接続'}</span>
      <button type="button" className="gps-button" onClick={gps.watching ? gps.stop : gps.start}>{gps.watching ? 'GPS停止' : 'GPS開始'}</button>
      {currentRow && <span className="current-station" role="status">現在地: {plainText(currentRow.StationName)}</span>}
      {(gps.error || sync.error) && <span className="connection-error" role="alert">{gps.error || sync.error}</span>}
    </div>
    <main className="workspace">
      <aside className={`sidebar ${menuOpen ? 'menu-open' : ''}`} aria-label="列車選択">
        <div className="source-card"><div className="source-icon">▤</div><div><strong>{sourceName}</strong><small>{groups.length} グループ · {groups.reduce((sum, item) => sum + item.Works.reduce((count, entry) => count + entry.Trains.length, 0), 0)} 列車</small></div></div>
        <label className="field-label" htmlFor="group-select">仕業グループ <span>Work Group</span></label>
        <select className="select" id="group-select" value={groupId} onChange={event => selectGroup(event.target.value)}>{groups.map(item => <option value={item.Id} key={item.Id}>{item.Name}</option>)}</select>
        <label className="field-label" htmlFor="work-select">仕業 <span>Work</span></label>
        <select className="select" id="work-select" value={workId} onChange={event => selectWork(event.target.value)}>{group?.Works.map(item => <option value={item.Id} key={item.Id}>{item.Name}</option>)}</select>
        <label className="field-label" htmlFor="train-search">列車 <span>Train</span><em>{work?.Trains.length ?? 0}</em></label>
        <input className="search" id="train-search" type="search" placeholder="列車番号・行先で検索" value={query} onChange={event => setQuery(event.target.value)} />
        <div className="train-list" role="listbox" aria-label="列車一覧">
          {filteredTrains.map(item => <button type="button" role="option" aria-selected={item.Id === trainId} className={`train-option ${item.Id === trainId ? 'selected' : ''}`} key={item.Id} onClick={() => setTrainId(item.Id)}><span className="train-number">{trainLabel(item)}</span><span className="train-route">{trainRouteSummary(item)}</span><span className="chevron">›</span></button>)}
          {filteredTrains.length === 0 && <div className="no-results">該当する列車はありません。</div>}
        </div>
        <div className="sidebar-footer"><button className="button secondary" type="button" onClick={() => void loadSample()}>サンプルを読み込む</button><p>JSONファイルはブラウザー内で読み込みます。</p></div>
      </aside>
      <section className="content">
        {train && work && group ? <>
          <div className="title-bar"><div><div className="eyebrow">{group.Name} <span>／</span> {work.Name}</div><h1>{trainLabel(train)}</h1><div className="train-subtitle">{plainText(train.Destination) || '行先未設定'} {train.TimetableRows.length ? `· ${train.TimetableRows.length} 行` : ''}</div></div><div className="title-actions"><button className="icon-button" type="button" aria-label="前の列車" disabled={trainIndex <= 0} onClick={() => setTrainId(work.Trains[trainIndex - 1].Id)}>‹</button><button className="icon-button" type="button" aria-label="次の列車" disabled={trainIndex < 0 || trainIndex >= work.Trains.length - 1} onClick={() => setTrainId(work.Trains[trainIndex + 1].Id)}>›</button></div></div>
          <TimetableViewer train={train} work={work} group={group} currentRowId={currentRow?.Id} onStartOperation={() => setOperationActive(true)} onStopOperation={() => { setOperationActive(false); gps.stop(); }} operationActive={operationActive} onStartLocation={gps.start} onStopLocation={gps.stop} locationActive={gps.watching} onSelectTrain={setTrainId} onOpenHorizontalTimetable={() => setHorizontalOpen(true)} />
        </> : <div className="empty-state"><img src={`${import.meta.env.BASE_URL}appicon.svg`} alt="" /><h1>{groups.length ? '列車を選択してください' : '時刻表が開かれていません'}</h1><p>{groups.length ? '仕業グループ、仕業、列車を選びます。' : 'ファイルまたはサーバーから時刻表を開いてください。'}</p></div>}
      </section>
    </main>
    {error && <div className="error-toast" role="alert"><span>{error}</span><button type="button" aria-label="閉じる" onClick={() => setError('')}>×</button></div>}
    {quickSwitchOpen && <QuickSwitch groups={groups} groupId={groupId} workId={workId} onGroup={selectGroup} onWork={selectWork} onTrain={(group, work, train) => { setGroupId(group); setWorkId(work); setTrainId(train); }} onClose={() => setQuickSwitchOpen(false)} />}
    {notice && <NotificationOverlay notice={notice} english={navigator.language.startsWith('en')} onAcknowledge={() => { sync.acknowledgeNotification(notice.id); setNotice(null); }} />}
  </div>{showingHorizontal && train && work && group && <HorizontalAppPage train={train} work={work} group={group} darkTheme={darkTheme} onBack={() => setHorizontalOpen(false)} onToggleTheme={() => setTheme(darkTheme ? 'light' : 'dark')} />}</>;
}

function RoutedApp() {
  const [route, setRoute] = useState(currentAppRoute);
  const [privacyAccepted, setPrivacyAccepted] = useState(hasPrivacyConsent);
  const previousPrivacy = useRef(privacyAccepted);
  useAnalyticsTracking(route, privacyAccepted);
  useCrashReporting(privacyAccepted);
  useEffect(() => {
    const update = () => {
      const accepted = hasPrivacyConsent();
      if (previousPrivacy.current && !accepted) reloadAfterConsentChange();
      previousPrivacy.current = accepted;
      setPrivacyAccepted(accepted);
      const nextRoute = currentAppRoute();
      if (!accepted && nextRoute !== '/start') {
        window.history.replaceState(null, '', appHref('/start'));
        setRoute('/start');
      } else setRoute(nextRoute);
    };
    update();
    window.addEventListener('hashchange', update);
    window.addEventListener('popstate', update);
    window.addEventListener('storage', update);
    window.addEventListener('pageshow', update);
    window.addEventListener(privacyConsentEvent, update);
    return () => {
      window.removeEventListener('hashchange', update);
      window.removeEventListener('popstate', update);
      window.removeEventListener('storage', update);
      window.removeEventListener('pageshow', update);
      window.removeEventListener(privacyConsentEvent, update);
    };
  }, []);
  if (!privacyAccepted || route === '/start') return <StartHomePage key={String(privacyAccepted)} onPrivacyAccepted={() => setPrivacyAccepted(true)} />;
  return route === '/settings' ? <SettingsPage /> : <App />;
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><RoutedApp /></React.StrictMode>);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL });
  });
}
