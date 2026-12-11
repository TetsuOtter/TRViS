import { parseTimetableJson, type Train, type Work, type WorkGroup } from './index';

export interface SelectedIds { groupId?: string; workId?: string; trainId?: string }
export interface SyncedData { locationM: number | null; timeMs: number; canStart: boolean; latitude: number | null; longitude: number | null; accuracyM: number | null }
export interface ServerNotification { id: string; title: string; summary: string; body: string; orderNumber: string; issuedAt: string; sender: string; receiver: string; important: boolean }
export type SyncEvent = { type: 'synced'; data: SyncedData } | { type: 'timetable'; groups: WorkGroup[] } | { type: 'select'; ids: SelectedIds } | { type: 'notification'; notice: ServerNotification } | { type: 'delete-notification'; id: string };

function obj(value: unknown): value is Record<string, unknown> { return typeof value === 'object' && value !== null && !Array.isArray(value); }
function str(value: unknown): string | undefined { return typeof value === 'string' ? value : undefined; }
function num(value: unknown): number | null { return typeof value === 'number' && Number.isFinite(value) ? value : null; }

export function parseSyncedData(value: unknown): SyncedData {
  const data = obj(value) ? value : {};
  return { locationM: num(data.Location_m), timeMs: num(data.Time_ms) ?? 0, canStart: typeof data.CanStart === 'boolean' ? data.CanStart : true,
    latitude: num(data.Latitude_deg), longitude: num(data.Longitude_deg), accuracyM: num(data.Accuracy_m) };
}

/** Replace the timetable at the scope indicated by the WebSocket envelope. */
export function applyTimetableMessage(groups: WorkGroup[], message: Record<string, unknown>): WorkGroup[] {
  const groupId = str(message.WorkGroupId), workId = str(message.WorkId), trainId = str(message.TrainId);
  if (!trainId && !workId && !groupId) return parseTimetableJson(message.Data);
  if (trainId) {
    if (!groupId || !workId || !obj(message.Data)) return groups;
    const train = message.Data as unknown as Train;
    if (!Array.isArray(train.TimetableRows)) return groups;
    return groups.map(group => group.Id === groupId ? { ...group, Works: group.Works.map(work => work.Id === workId ? { ...work,
      Trains: work.Trains.some(item => item.Id === trainId) ? work.Trains.map(item => item.Id === trainId ? train : item) : [...work.Trains, train] } : work) } : group);
  }
  if (workId) {
    if (!groupId || !obj(message.Data)) return groups;
    const work = message.Data as unknown as Work;
    if (!Array.isArray(work.Trains)) return groups;
    return groups.map(group => group.Id === groupId ? { ...group, Works: group.Works.some(item => item.Id === workId) ? group.Works.map(item => item.Id === workId ? work : item) : [...group.Works, work] } : group);
  }
  if (!obj(message.Data)) return groups;
  const group = message.Data as unknown as WorkGroup;
  if (!Array.isArray(group.Works)) return groups;
  return groups.some(item => item.Id === groupId) ? groups.map(item => item.Id === groupId ? group : item) : [...groups, group];
}

export function parseServerMessage(raw: string, groups: WorkGroup[]): SyncEvent | null {
  let message: unknown;
  try { message = JSON.parse(raw); } catch { return null; }
  if (!obj(message)) return null;
  switch (message.MessageType) {
    case 'SyncedData': return { type: 'synced', data: parseSyncedData(message) };
    case 'Timetable':
      try { return { type: 'timetable', groups: applyTimetableMessage(groups, message) }; } catch { return null; }
    case 'SelectTrain': case 'OpenTimetable': return { type: 'select', ids: { groupId: str(message.WorkGroupId), workId: str(message.WorkId), trainId: str(message.TrainId) } };
    case 'Notification': return { type: 'notification', notice: { id: str(message.Id) ?? '', title: str(message.Title) ?? '通告', summary: str(message.Summary) ?? str(message.Title) ?? '通告', body: str(message.Body) ?? '', orderNumber: str(message.OrderNumber) ?? '', issuedAt: str(message.IssuedAt) ?? '', sender: str(message.Sender) ?? '', receiver: str(message.Receiver) ?? '', important: Number(message.Priority ?? 0) > 0 } };
    case 'DeleteNotification': return str(message.Id) ? { type: 'delete-notification', id: str(message.Id)! } : null;
    default: return null;
  }
}

export function idUpdate(ids: SelectedIds): string {
  return JSON.stringify({ ...(ids.groupId && { WorkGroupId: ids.groupId }), ...(ids.workId && { WorkId: ids.workId }), ...(ids.trainId && { TrainId: ids.trainId }) });
}

export function httpSyncUrl(endpoint: string, ids: SelectedIds): string {
  const url = new URL(endpoint);
  for (const [key, value] of [['workgroup', ids.groupId], ['work', ids.workId], ['train', ids.trainId]] as const) {
    if (value) url.searchParams.set(key, value); else url.searchParams.delete(key);
  }
  return url.toString();
}
