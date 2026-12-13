import { useEffect, useRef, useState } from 'react';
import { httpSyncUrl, idUpdate, parseServerMessage, parseSyncedData, type SelectedIds, type ServerNotification, type SyncedData, type WorkGroup } from '@trvis/core';
import { takeWebSocket } from './webSocketHandoff';

export type ConnectionState = 'disconnected' | 'connecting' | 'connected' | 'error';

/** Browser adapter for TRViS HTTP polling and WebSocket push. */
export function useExternalData(groups: WorkGroup[], ids: SelectedIds, onTimetable: (groups: WorkGroup[]) => void, onSelect: (ids: SelectedIds) => void, onNotification?: (notice: ServerNotification | null) => void) {
  const [endpoint, setEndpoint] = useState('');
  const [connection, setConnection] = useState<ConnectionState>('disconnected');
  const [synced, setSynced] = useState<SyncedData | null>(null);
  const [error, setError] = useState('');
  const current = useRef({ groups, ids, onTimetable, onSelect, onNotification });
  current.current = { groups, ids, onTimetable, onSelect, onNotification };
  const socket = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!endpoint) { setConnection('disconnected'); return; }
    let disposed = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let poll: ReturnType<typeof setInterval> | undefined;
    let controller: AbortController | undefined;
    setConnection('connecting');
    setError('');
    const url = new URL(endpoint);
    if (url.protocol === 'ws:' || url.protocol === 'wss:') {
      const connect = () => {
        if (disposed) return;
        setConnection('connecting');
        const handoff = takeWebSocket(endpoint);
        const ws = handoff?.socket ?? new WebSocket(endpoint);
        socket.current = ws;
        ws.onopen = () => {
          setConnection('connected');
          if (!handoff) {
            ws.send(JSON.stringify({ MessageType: 'RequestServerInfo' }));
            ws.send(JSON.stringify({ MessageType: 'RequestDiagramInfo' }));
          }
          ws.send(idUpdate(current.current.ids));
        };
        ws.onmessage = event => {
          if (disposed || socket.current !== ws) return;
          if (typeof event.data !== 'string') return;
          const parsed = parseServerMessage(event.data, current.current.groups);
          if (parsed?.type === 'synced') setSynced(parsed.data);
          if (parsed?.type === 'timetable') current.current.onTimetable(parsed.groups);
          if (parsed?.type === 'select') current.current.onSelect(parsed.ids);
          if (parsed?.type === 'notification') current.current.onNotification?.(parsed.notice);
          if (parsed?.type === 'delete-notification') current.current.onNotification?.(null);
        };
        ws.onerror = () => setError('WebSocket 接続でエラーが発生しました');
        ws.onclose = () => {
          if (disposed || socket.current !== ws) return;
          setConnection('error');
          retry = setTimeout(connect, 3000);
        };
        if (handoff) {
          ws.onopen?.(new Event('open'));
          for (const data of handoff.messages) ws.onmessage?.(new MessageEvent('message', { data }));
        }
      };
      connect();
    } else {
      const fetchSync = async () => {
        controller?.abort();
        controller = new AbortController();
        try {
          const response = await fetch(httpSyncUrl(endpoint, current.current.ids), { signal: controller.signal });
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          setSynced(parseSyncedData(await response.json()));
          setConnection('connected');
          setError('');
        } catch (cause) {
          if (disposed || controller?.signal.aborted) return;
          setConnection('error');
          setError(cause instanceof Error ? cause.message : '通信に失敗しました');
        }
      };
      void fetchSync();
      poll = setInterval(() => void fetchSync(), 2000);
    }
    return () => {
      disposed = true;
      clearTimeout(retry);
      clearInterval(poll);
      controller?.abort();
      socket.current?.close();
      socket.current = null;
    };
  }, [endpoint]);

  useEffect(() => {
    if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(idUpdate(ids));
  }, [ids.groupId, ids.workId, ids.trainId]);

  function connect(value: string) {
    try {
      const url = new URL(value);
      if (!['http:', 'https:', 'ws:', 'wss:'].includes(url.protocol)) throw new Error('HTTP(S) または WebSocket の URL を指定してください');
      setEndpoint(url.toString());
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'URLが正しくありません'); }
  }

  function acknowledgeNotification(id: string) {
    if (id && socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify({ MessageType: 'AcknowledgeNotification', Id: id }));
  }

  return { endpoint, connection, synced, error, connect, acknowledgeNotification, disconnect: () => { const previous = socket.current; socket.current = null; previous?.close(); setEndpoint(''); setSynced(null); setError(''); } };
}

/** Geolocation starts only after the user presses the GPS button. */
export function useGps() {
  const [position, setPosition] = useState<GeolocationPosition | null>(null);
  const [error, setError] = useState('');
  const [watching, setWatching] = useState(false);
  const watchId = useRef<number | null>(null);
  useEffect(() => () => { if (watchId.current != null) navigator.geolocation?.clearWatch(watchId.current); }, []);
  function start() {
    if (watchId.current != null) return;
    if (!navigator.geolocation) { setError('このブラウザーは位置情報に対応していません'); return; }
    setError('');
    watchId.current = navigator.geolocation.watchPosition(value => { setPosition(value); setError(''); }, cause => {
      // PositionUnavailable / Timeout are transient: keep the watch alive so
      // GPS updates (and marker following) can resume without another ON tap.
      if (cause.code === 1) {
        if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current);
        watchId.current = null;
        setWatching(false);
      }
      setError(cause.message || (cause.code === 1 ? '位置情報の使用が許可されていません' : '現在位置を再取得しています'));
    }, { enableHighAccuracy: true, maximumAge: 5000 });
    setWatching(true);
  }
  function stop() {
    if (watchId.current != null) navigator.geolocation?.clearWatch(watchId.current);
    watchId.current = null;
    setWatching(false);
    setPosition(null);
  }
  return { position, error, watching, start, stop };
}
