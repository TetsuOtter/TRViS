import type { TimetableRow } from './index';

export interface Coordinates { latitude: number; longitude: number; accuracy?: number }

export function distanceMeters(a: Coordinates, b: Coordinates): number {
  const rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad, dLon = (b.longitude - a.longitude) * rad;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLon / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

/** Returns the nearest station within its detection radius; no match while in transit. */
export function detectStation(rows: TimetableRow[], position: Coordinates): { row: TimetableRow; distanceM: number } | null {
  let nearest: { row: TimetableRow; distanceM: number } | null = null;
  for (const row of rows) {
    if (typeof row.Latitude_deg !== 'number' || typeof row.Longitude_deg !== 'number') continue;
    const distanceM = distanceMeters(position, { latitude: row.Latitude_deg, longitude: row.Longitude_deg });
    const radius = row.OnStationDetectRadius_m ?? 200;
    if (distanceM <= radius && (!nearest || distanceM < nearest.distanceM)) nearest = { row, distanceM };
  }
  return nearest;
}

export function detectStationByDistance(rows: TimetableRow[], locationM: number): TimetableRow | null {
  const positioned = rows.filter(row => typeof row.Location_m === 'number').sort((a, b) => (a.Location_m ?? 0) - (b.Location_m ?? 0));
  return positioned.filter(row => (row.Location_m ?? 0) <= locationM).at(-1) ?? null;
}
