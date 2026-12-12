import { useState } from 'react';
import { materialIcons } from './materialIcons';
import { appHref } from './routes';
import './connect-server.css';

export function ConnectServerDialog({ english, onClose }: { english: boolean; onClose: () => void }) {
  const [keepHistory, setKeepHistory] = useState(true);
  return <div className="connect-server-backdrop" role="presentation" onClick={onClose}>
    <div className={`connect-server-dialog ${english ? 'english' : 'japanese'}`} role="dialog" aria-modal="true" aria-label={english ? 'Load from Server' : 'サーバーから読み込み'} onClick={event => event.stopPropagation()}>
      <div className="connect-server-heading"><h2>{english ? 'Load from Server' : 'サーバーから読み込み'}</h2><button type="button" className="web-material-icon" aria-label={english ? 'Close' : '閉じる'} onClick={onClose}>{materialIcons.close}</button></div>
      <form onSubmit={event => {
        event.preventDefault();
        const url = new FormData(event.currentTarget).get('url');
        if (url) { if (keepHistory) localStorage.setItem('trvis-last-server-url', String(url)); sessionStorage.setItem('trvis-server-url', String(url)); window.location.href = appHref('/'); }
      }}>
        <label className="connect-server-url">URL<input name="url" type="url" required placeholder="https://example.com/timetable.json" defaultValue={localStorage.getItem('trvis-last-server-url') || ''} /></label>
        <p className="connect-server-help">{english ? 'Specify the URL of a timetable file (.json / .sqlite), or a realtime delivery server (ws:// / wss://).' : <>時刻表ファイル (.json / .sqlite) のURL、または<br />リアルタイム配信サーバー (ws:// / wss://) のURLを指定できます。</>}</p>
        <label className="connect-server-history"><span>{english ? 'Keep URL in history' : 'URLを履歴に残す'}<small>{english ? 'When off, this load is one-time only and not kept in history.' : 'OFFにすると、今回限りの読み込みとして履歴には残しません。'}</small></span><input type="checkbox" checked={keepHistory} onChange={event => setKeepHistory(event.target.checked)} /></label>
        <button className="connect-server-submit" type="submit">{english ? 'Load' : '読み込む'}</button>
      </form>
    </div>
  </div>;
}
