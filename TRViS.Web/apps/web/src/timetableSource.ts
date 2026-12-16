import { parseTimetableJson, type WorkGroup } from '@trvis/core';
import { closePendingWebSocket } from './webSocketHandoff';
export type TimetableSource = { groups: WorkGroup[]; name: string; endpoint?: string; icon?: string; autoOpen?: boolean };
let current: TimetableSource | null = null;
export function readTimetableSource(): TimetableSource | null {
  if (current) return current;
  try {
    const value = sessionStorage.getItem('trvis-active-timetable');
    if (value) current = JSON.parse(value) as TimetableSource;
  } catch { /* No persisted source. */ }
  return current;
}
export function saveTimetableSource(source: TimetableSource): void {
  current = source;
  try { sessionStorage.setItem('trvis-active-timetable', JSON.stringify(source)); } catch { /* Large attachments can stay in SPA memory. */ }
}
/** The viewer needs a timetable chosen on Home (or handed off by upload/server); otherwise Home is the entry screen. */
export function hasActiveTimetable(): boolean {
  if (readTimetableSource()) return true;
  try { return Boolean(sessionStorage.getItem('trvis-upload') || sessionStorage.getItem('trvis-server-url')); } catch { return false; }
}
export function parseTimetableSource(value: unknown, name: string): TimetableSource {
  const groups = parseTimetableJson(value);
  if (!groups.length) throw new Error('仕業グループがありません');
  return { groups, name };
}
export function clearTimetableSource(): void {
  closePendingWebSocket();
  current = null;
  for (const key of ['trvis-active-timetable', 'trvis-upload', 'trvis-upload-name', 'trvis-server-url', 'trvis-selected-group', 'trvis-selected-work', 'trvis-selected-train']) sessionStorage.removeItem(key);
}
