import { parseServerMessage } from '@trvis/core';
import { parseTimetableSource, type TimetableSource } from './timetableSource';
import { holdWebSocket } from './webSocketHandoff';

export function isTrvisLink(value: string): boolean {
  try { return new URL(value.trim()).protocol === 'trvis:'; } catch { return false; }
}
export function serverHistory(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem('trvis-server-history') || '[]') as string[];
    const legacy = localStorage.getItem('trvis-last-server-url');
    return saved.length ? [...saved].reverse() : legacy ? [legacy] : [];
  } catch { return []; }
}
function remember(value: string) {
  const history = serverHistory().reverse().filter(item => item !== value);
  history.push(value);
  try { localStorage.setItem('trvis-server-history', JSON.stringify(history.slice(-32))); } catch { /* Loading doesn't depend on history storage. */ }
}
function externalUrl(value: string): URL {
  const url = new URL(value);
  if (!['http:', 'https:', 'ws:', 'wss:'].includes(url.protocol)) throw new Error('HTTP(S) / WebSocket URLを指定してください');
  return url;
}
function checkVersion(version: string) {
  if (!/^\d+\.\d+(?:\.\d+){0,2}$/.test(version)) throw new Error('バージョンが正しくありません');
  const parts = version.split('.').map(Number);
  const maximum = [1, 0, -1, -1];
  for (let index = 0; index < maximum.length; index++) {
    const value = parts[index] ?? -1;
    if (value < maximum[index]) return;
    if (value > maximum[index]) throw new Error('このAppLinkのバージョンには対応していません');
  }
}
export async function loadFromServer(input: string, english: boolean, keepHistory: boolean, signal: AbortSignal): Promise<TimetableSource | null> {
  const original = input.trim();
  let resource: URL | null = null;
  let bytes: Uint8Array | null = null;
  let realtime: URL | null = null;
  let compressed = false;
  const appLink = isTrvisLink(original);
  if (appLink) {
    const link = new URL(original);
    if (link.hostname !== 'app' || !['/open/json', '/open/sqlite'].includes(link.pathname) || !link.search) throw new Error('TRViS AppLinkが正しくありません');
    if (link.pathname !== '/open/json') throw new Error('Web版でこのAppLinkのファイル形式は開けません');
    checkVersion(link.searchParams.get('ver') || '1.0');
    const compression = link.searchParams.get('cmp') || 'none';
    if (!['none', 'gzip'].includes(compression) || !['none', ''].includes(link.searchParams.get('enc') || 'none')) throw new Error('圧縮・暗号化形式に対応していません');
    compressed = compression === 'gzip';
    if (link.searchParams.has('local')) throw new Error(english ? 'Use Select File to open a local timetable in the Web app.' : 'Web版では「ファイルを選択」からローカルの時刻表を開いてください。');
    const path = link.searchParams.get('path');
    const data = link.searchParams.get('data');
    if (path) resource = externalUrl(path);
    else if (data) {
      const base64 = data.replace(/-/g, '+').replace(/_/g, '/').replace(/ /g, '+');
      bytes = Uint8Array.from(atob(base64), character => character.charCodeAt(0));
    } else throw new Error('時刻表のURLまたはデータがありません');
    if (link.searchParams.get('rts')) realtime = externalUrl(link.searchParams.get('rts')!);
  } else resource = externalUrl(original);
  const destination = resource?.href;
  const historyKey = resource && ['http:', 'https:'].includes(resource.protocol) ? resource.href : original;
  if (destination && (!serverHistory().includes(historyKey) || appLink && resource?.protocol.startsWith('http'))) {
    if (!window.confirm(`${english ? 'Load from this destination?' : 'この接続先から読み込みますか？'}\n${destination}`)) return null;
  }
  signal.throwIfAborted();
  if (resource?.protocol === 'ws:' || resource?.protocol === 'wss:') {
    const source = await loadWebSocket(resource.href, signal);
    if (keepHistory) remember(historyKey);
    return source;
  }
  if (resource) {
    const head = await fetch(resource, { method: 'HEAD', signal });
    if (!head.ok || head.status === 204) throw new Error(`HEAD HTTP ${head.status}`);
    const size = head.headers.get('content-length');
    if (!window.confirm(english ? `Download this timetable?\n${size ? `${size} bytes` : 'File size unknown'}` : `時刻表をダウンロードしますか？\n${size ? `${size} バイト` : 'ファイルサイズは不明です'}`)) return null;
    const response = await fetch(resource, { signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    bytes = new Uint8Array(await response.arrayBuffer());
  }
  if (!bytes) throw new Error('時刻表がありません');
  if (compressed && bytes[0] === 31 && bytes[1] === 139) bytes = new Uint8Array(await new Response(new Blob([Uint8Array.from(bytes).buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  signal.throwIfAborted();
  const source = parseTimetableSource(new TextDecoder().decode(bytes), resource?.href || (english ? 'QR timetable' : 'QRコードの時刻表'));
  source.autoOpen = Boolean(resource);
  if (realtime && (!resource || realtime.host !== resource.host)) {
    if (!window.confirm(`${english ? 'Connect to this external synchronization server?' : '外部の同期サーバーに接続しますか？'}\n${realtime.href}`)) realtime = null;
  }
  source.endpoint = realtime?.href;
  if (keepHistory) remember(historyKey);
  return source;
}

function loadWebSocket(endpoint: string, signal: AbortSignal): Promise<TimetableSource> {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(endpoint);
    const timeout = setTimeout(() => finish(new Error('時刻表の受信がタイムアウトしました')), 20_000);
    let settled = false;
    const buffered: string[] = [];
    const abort = () => finish(new DOMException('Cancelled', 'AbortError'));
    const finish = (error?: Error, source?: TimetableSource) => {
      if (settled) return;
      settled = true; clearTimeout(timeout); signal.removeEventListener('abort', abort);
      if (error) socket.close(); else holdWebSocket(socket, buffered);
      if (error) reject(error); else resolve(source!);
    };
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) { abort(); return; }
    let icon: string | undefined;
    socket.onopen = () => {
      for (const MessageType of ['RequestServerInfo', 'RequestDiagramInfo']) socket.send(JSON.stringify({ MessageType }));
      socket.send('{}');
    };
    socket.onmessage = event => {
      if (typeof event.data !== 'string') return;
      if (settled) { buffered.push(event.data); if (buffered.length > 128) buffered.shift(); return; }
      try {
        const message = JSON.parse(event.data);
        if (message.MessageType === 'ServerInfo' && typeof message.IconImage === 'string') icon = message.IconImage;
        const result = parseServerMessage(event.data, []);
        if (result?.type === 'timetable' && result.groups.length) finish(undefined, { groups: result.groups, name: endpoint, endpoint, icon, autoOpen: true });
      } catch { /* Wait for a supported timetable envelope. */ }
    };
    socket.onerror = () => finish(new Error('WebSocketに接続できませんでした'));
    socket.onclose = () => { if (!settled) finish(new Error('時刻表を受信する前に接続が終了しました')); };
  });
}
