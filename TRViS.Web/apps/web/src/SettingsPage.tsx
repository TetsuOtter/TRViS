import { useEffect, useState } from 'react';
import { appHref, navigateApp } from './routes';
import './settings-page.css';
import { AnalyticsPreferences } from './analytics/AnalyticsPreferences';

type Settings = { rgb: [number, number, number]; language: string; interval: string; speed: string; showMap: boolean; keepOn: boolean; buttonName: string; theme: string; pdf: string };
const defaults: Settings = { rgb: [85, 136, 51], language: '日本語', interval: '1', speed: '1', showMap: false, keepOn: false, buttonName: '電車時刻表', theme: 'system', pdf: '' };
function saved(): Settings { try { return { ...defaults, ...JSON.parse(localStorage.getItem('trvis-settings') || '{}') }; } catch { return defaults; } }

export function SettingsPage() {
  const [settings, setSettings] = useState<Settings>(saved);
  const english = navigator.language.startsWith('en');
  const dark = localStorage.getItem('trvis-theme') === 'dark' || (localStorage.getItem('trvis-theme') !== 'light' && matchMedia('(prefers-color-scheme:dark)').matches);
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; }, [dark]);
  const words = english ? {
    title: 'Settings', reload: 'Reload Saved', save: 'Save', language: 'Language', interval: 'Location update interval', speed: 'Time progression', advanced: 'Advanced settings', map: 'Show map beside content in landscape', screen: 'Keep screen on while running', button: 'Horizontal timetable button label', theme: 'App theme', pdf: 'PDF render engine', pdfHint: "If PDFs don't display correctly, switch to another engine.", log: 'Log File Path', system: 'Follow system', real: '1x (real time)',
  } : {
    title: '設定', reload: '保存値を再読込', save: '保存', language: '言語', interval: '位置情報の取得間隔', speed: '時間の進み方', advanced: '高度な設定', map: '横向きにした際に、横に地図を表示する', screen: '運行中は画面OFFを抑制する', button: '横型時刻表ボタンの表示名', theme: 'アプリのテーマ', pdf: 'PDFの描画エンジン', pdfHint: 'PDFがうまく表示されない場合は、別のエンジンに切り替えてください。', log: 'ログファイルの場所', system: 'システムに従う', real: '1倍速（リアルタイム）',
  };
  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => setSettings(current => ({ ...current, [key]: value }));
  return <div className="settings-page">
    <header className="settings-header"><a href={appHref('/start')} onClick={event => { event.preventDefault(); navigateApp('/start'); }} aria-label={english ? 'Back' : '戻る'}>{'\ue5cb'}</a><strong>{words.title}</strong></header>
    <main className="settings-scroll"><div className="settings-actions"><button onClick={() => setSettings(saved())}>{words.reload}</button><button onClick={() => { localStorage.setItem('trvis-settings', JSON.stringify(settings)); localStorage.setItem('trvis-theme', settings.theme); document.documentElement.dataset.theme = settings.theme === 'dark' || (settings.theme === 'system' && matchMedia('(prefers-color-scheme:dark)').matches) ? 'dark' : 'light'; }}>{words.save}</button></div>
      <section className="settings-card settings-rgb">{settings.rgb.map((value, index) => <div className="settings-rgb-row" key={index}><input aria-label={['Red', 'Green', 'Blue'][index]} type="range" min="0" max="255" value={value} style={{ background: `linear-gradient(to right,#168aff ${value / 255 * 100}%,${dark ? '#222' : '#ddd'} ${value / 255 * 100}%)` }} onChange={event => set('rgb', settings.rgb.map((item, at) => at === index ? Number(event.target.value) : item) as Settings['rgb'])} /><span>{String(value).padStart(3, '0')} (0x{value.toString(16).padStart(2, '0').toUpperCase()})</span></div>)}</section>
      <section className="settings-card"><label>{words.language}<select value={settings.language} onChange={event => set('language', event.target.value)}><option>日本語</option><option>English</option><option>{words.system}</option></select></label></section>
      <section className="settings-card"><label>{words.interval}<select value={settings.interval} onChange={event => set('interval', event.target.value)}><option>1</option><option>5</option><option>10</option></select></label></section>
      <section className="settings-card"><label>{words.speed}<select value={settings.speed} onChange={event => set('speed', event.target.value)}><option value="1">{words.real}</option><option value="30">30x</option><option value="60">60x</option></select></label></section>
      <section className="settings-card settings-advanced"><span>{words.advanced}</span><label>{words.map}<input type="checkbox" checked={settings.showMap} onChange={event => set('showMap', event.target.checked)} /></label><label>{words.screen}<input type="checkbox" checked={settings.keepOn} onChange={event => set('keepOn', event.target.checked)} /></label><label>{words.button}<select value={settings.buttonName} onChange={event => set('buttonName', event.target.value)}><option>電車時刻表</option><option>横型時刻表</option></select></label></section>
      <section className="settings-card"><label>{words.theme}<select value={settings.theme} onChange={event => set('theme', event.target.value)}><option value="system">{words.system}</option><option value="light">Light</option><option value="dark">Dark</option></select></label></section>
      <section className="settings-card"><label>{words.pdf}<small>{words.pdfHint}</small><select value={settings.pdf} onChange={event => set('pdf', event.target.value)}><option value="">pdf.js</option><option>Browser</option></select></label></section>
      <section className="settings-card settings-log"><label>{words.log}<span>/UITEST/TRViS.InternalFiles/Logs</span></label></section>
      <section className="settings-card"><AnalyticsPreferences /></section>
    </main>
  </div>;
}
