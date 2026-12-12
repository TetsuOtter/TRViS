import { useEffect, useRef, useState } from 'react';
import { materialIcons } from './materialIcons';
import { loadFromServer, serverHistory } from './loadFromServer';
import type { TimetableSource } from './timetableSource';
import './connect-server.css';

export function ConnectServerDialog({ english, onClose, onLoaded }: { english: boolean; onClose: () => void; onLoaded: (source: TimetableSource) => void }) {
  const [keepHistory, setKeepHistory] = useState(true);
  const [history] = useState(serverHistory);
  const [newConnection, setNewConnection] = useState(() => serverHistory().length === 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const controller = useRef<AbortController | null>(null);
  const loading = useRef(false);
  useEffect(() => () => controller.current?.abort(), []);
  async function connect(url: string, save: boolean) {
    if (loading.current) return;
    loading.current = true; setBusy(true); setError('');
    controller.current = new AbortController();
    try {
      const source = await loadFromServer(url, english, save, controller.current.signal);
      if (source && !controller.current.signal.aborted) onLoaded(source);
    } catch (cause) {
      if (!controller.current.signal.aborted) setError(`${english ? 'Could not load timetable' : '時刻表を読み込めませんでした'}: ${cause instanceof Error ? cause.message : String(cause)}`);
    } finally { loading.current = false; setBusy(false); }
  }
  const close = () => { controller.current?.abort(); onClose(); };
  return <div className="connect-server-backdrop" role="presentation" onClick={close}>
    <div className={`connect-server-dialog ${english ? 'english' : 'japanese'}`} role="dialog" aria-modal="true" aria-label={english ? 'Load from Server' : 'サーバーから読み込み'} onClick={event => event.stopPropagation()}>
      <div className="connect-server-heading"><h2>{english ? 'Load from Server' : 'サーバーから読み込み'}</h2><button type="button" className="web-material-icon" aria-label={english ? 'Close' : '閉じる'} onClick={close}>{materialIcons.close}</button></div>
      {!newConnection ? <div className="server-history-list"><p>{english ? 'Select a saved destination.' : '履歴から接続先を選択してください。'}</p>{history.map(url => <button type="button" key={url} disabled={busy} onClick={() => void connect(url, true)}><strong>{(() => { try { return new URL(url).host; } catch { return url; } })()}</strong><small>{url}</small></button>)}<button type="button" onClick={() => setNewConnection(true)}>{english ? '+ New connection' : '＋ 新規接続'}</button></div> : <form onSubmit={event => { event.preventDefault(); const url = new FormData(event.currentTarget).get('url'); if (url) void connect(String(url), keepHistory); }}>
        {history.length > 0 && <button type="button" onClick={() => setNewConnection(false)}>{english ? 'Back to history' : '履歴に戻る'}</button>}
        <label className="connect-server-url">URL<input name="url" type="url" required placeholder="https://example.com/timetable.json" disabled={busy} /></label>
        <p className="connect-server-help">{english ? 'Specify a timetable JSON URL, a TRViS AppLink, or a realtime delivery server (ws:// / wss://).' : <>時刻表JSONのURL、TRViS AppLink、または<br />リアルタイム配信サーバー (ws:// / wss://) のURLを指定できます。</>}</p>
        <label className="connect-server-history"><span>{english ? 'Keep URL in history' : 'URLを履歴に残す'}<small>{english ? 'When off, this load is one-time only and not kept in history.' : 'OFFにすると、今回限りの読み込みとして履歴には残しません。'}</small></span><input type="checkbox" checked={keepHistory} disabled={busy} onChange={event => setKeepHistory(event.target.checked)} /></label>
        <button className="connect-server-submit" type="submit" disabled={busy}>{english ? 'Load' : '読み込む'}</button>
      </form>}
      {busy && <p role="status">{english ? 'Loading…' : '読み込み中…'}</p>}{error && <p className="server-load-error" role="alert">{error}</p>}
    </div>
  </div>;
}
