/** The JSON format shared with the MAUI sample data. Unknown fields are preserved. */
export interface TimetableRow {
  Id: string;
  StationName: string;
  Arrive?: string;
  Departure?: string;
  DriveTime_MM?: number;
  DriveTime_SS?: number;
  TrackName?: string;
  RunInLimit?: number;
  RunOutLimit?: number;
  Remarks?: string;
  IsPass?: boolean;
  HasBracket?: boolean;
  IsOperationOnlyStop?: boolean;
  IsInfoRow?: boolean;
  RecordType?: number;
  IsLastStop?: boolean;
  MarkerColor?: string;
  MarkerText?: string;
  Location_m?: number;
  Latitude_deg?: number;
  Longitude_deg?: number;
  OnStationDetectRadius_m?: number;
  [key: string]: unknown;
}

export interface Train {
  Id: string;
  Direction?: number;
  TrainNumber?: string;
  Destination?: string;
  MaxSpeed?: string;
  SpeedType?: string;
  NominalTractiveCapacity?: string;
  CarCount?: number;
  BeforeDeparture?: string;
  BeginRemarks?: string;
  Remarks?: string;
  AfterRemarks?: string;
  AfterArrive?: string;
  TrainInfo?: string;
  NextTrainId?: string;
  TimetableRows: TimetableRow[];
  [key: string]: unknown;
}

/** Follow MAUI's train chains, then order each chain by its first service day and departure. */
export function orderTrains(trains: readonly Train[]): Train[] {
  const byId = new Map(trains.map(train => [train.Id, train]));
  const successors = new Set(trains.map(train => train.NextTrainId).filter((id): id is string => Boolean(id)));
  const heads = trains.filter(train => !successors.has(train.Id));
  const starts = heads.length ? heads : trains;
  const visited = new Set<string>();
  const chains: Train[][] = [];
  for (const head of starts) {
    const chain: Train[] = [];
    let train: Train | undefined = head;
    while (train && !visited.has(train.Id)) {
      chain.push(train);
      visited.add(train.Id);
      train = train.NextTrainId ? byId.get(train.NextTrainId) : undefined;
    }
    if (chain.length) chains.push(chain);
  }
  for (const train of trains) if (!visited.has(train.Id)) chains.push([train]);
  const departure = (train: Train) => train.TimetableRows.find(row => row.Departure)?.Departure ?? '';
  chains.sort((a, b) => (Number(a[0].DayCount ?? 0) - Number(b[0].DayCount ?? 0)) || departure(a[0]).localeCompare(departure(b[0])));
  return chains.flat();
}

export interface Work {
  Id: string;
  Name: string;
  AffectDate?: string;
  Remarks?: string;
  HasETrainTimetable?: boolean;
  ETrainTimetableContentType?: number;
  ETrainTimetableContent?: string;
  Trains: Train[];
  [key: string]: unknown;
}

export interface WorkGroup {
  Id: string;
  Name: string;
  Works: Work[];
  [key: string]: unknown;
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requiredString(value: unknown, path: string): string {
  if (typeof value !== 'string') throw new Error(`${path} は文字列である必要があります`);
  return value;
}

function array(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(`${path} は配列である必要があります`);
  return value;
}

/** Validate the hierarchy before it reaches a renderer. Accepts extra JSON fields. */
export function parseTimetableJson(input: string | unknown): WorkGroup[] {
  const source: unknown = typeof input === 'string' ? JSON.parse(input) : input;
  // MAUI's JSON loader fills omitted/null/empty IDs instead of requiring them.
  // Reserve supplied IDs first, including those appearing later in the hierarchy.
  const reserved = new Set<string>();
  const reserve = (value: unknown): void => {
    if (Array.isArray(value)) { value.forEach(reserve); return; }
    if (!record(value)) return;
    if (typeof value.Id === 'string') reserved.add(value.Id);
    for (const key of ['Works', 'Trains', 'TimetableRows']) reserve(value[key]);
  };
  reserve(source);
  const id = (value: unknown, path: string): string => {
    if (value != null && value !== '') return requiredString(value, path);
    let generated: string;
    do { generated = crypto.randomUUID(); } while (reserved.has(generated));
    reserved.add(generated);
    return generated;
  };
  return array(source, 'ルート').map((group, gi) => {
    const gp = `仕業グループ[${gi}]`;
    if (!record(group)) throw new Error(`${gp} はオブジェクトである必要があります`);
    const groupId = id(group.Id, `${gp}.Id`);
    requiredString(group.Name, `${gp}.Name`);
    const works = array(group.Works, `${gp}.Works`).map((work, wi) => {
      const wp = `${gp}.Works[${wi}]`;
      if (!record(work)) throw new Error(`${wp} はオブジェクトである必要があります`);
      const workId = id(work.Id, `${wp}.Id`);
      requiredString(work.Name, `${wp}.Name`);
      const trains = array(work.Trains, `${wp}.Trains`).map((train, ti) => {
        const tp = `${wp}.Trains[${ti}]`;
        if (!record(train)) throw new Error(`${tp} はオブジェクトである必要があります`);
        const trainId = id(train.Id, `${tp}.Id`);
        const rows = array(train.TimetableRows ?? [], `${tp}.TimetableRows`).map((row, ri) => {
          const rp = `${tp}.TimetableRows[${ri}]`;
          if (!record(row)) throw new Error(`${rp} はオブジェクトである必要があります`);
          const rowId = id(row.Id, `${rp}.Id`);
          requiredString(row.StationName, `${rp}.StationName`);
          return { ...row, Id: rowId, IsInfoRow: row.IsInfoRow ?? (row.RecordType === 2 || row.RecordType === 3) } as TimetableRow;
        });
        return { ...train, Id: trainId, TimetableRows: rows } as Train;
      });
      // A missing NextTrainId follows the next JSON entry; an explicit empty
      // string ends the chain, matching LoaderJson.
      trains.forEach((train, index) => {
        if (train.NextTrainId == null) train.NextTrainId = trains[index + 1]?.Id;
      });
      return { ...work, Id: workId, Trains: trains } as Work;
    });
    return { ...group, Id: groupId, Works: works } as WorkGroup;
  });
}

export function findTrain(work: Work, id: string): Train | undefined {
  return work.Trains.find(train => train.Id === id);
}

export function trainLabel(train: Train): string {
  return train.TrainNumber?.trim() || train.Id;
}

/** Matches the MAUI StringUtils and timetable label converters. */
export function toWide(value: string): string {
  return [...value].map(char => {
    const code = char.charCodeAt(0);
    return code >= 0x21 && code <= 0x7e ? String.fromCharCode(code - 0x21 + 0xff01) : char;
  }).join('');
}

export function nativeTrainNumber(value: string): string {
  const chars = [...value];
  return chars.length <= 6 ? chars.map(toWide).join('\u2002')
    : chars.length <= 9 ? chars.map(toWide).join('\u2009') : value;
}

export function nativeStationName(value: string): string {
  const chars = [...value];
  const gap = chars.length === 2 ? '\u2002'.repeat(4) : chars.length === 3 ? '\u2002' : chars.length === 4 ? '\u2009' : '';
  return gap ? chars.map(toWide).join(gap) : value;
}

/** Matches DTAC DestinationFormatter, including full-width parentheses. */
export function formatDestination(value?: string): string | null {
  if (!value) return null;
  const chars = [...value];
  const spaced = chars.length === 1 ? `\u2002${value}\u2002`
    : chars.length === 2 ? `${chars[0]}\u2002${chars[1]}` : value;
  return `（${spaced}行）`;
}

/** Display partial times exactly as supplied in the source (e.g. :26:10). */
export function displayTime(value?: string): string {
  return value?.trim() || '—';
}

export function driveTime(row: TimetableRow): string {
  const minutes = row.DriveTime_MM;
  const seconds = row.DriveTime_SS;
  if (minutes == null && seconds == null) return '';
  return seconds == null ? String(minutes ?? 0) : `${minutes ?? 0}:${String(seconds).padStart(2, '0')}`;
}

/** Endpoints of the service, ignoring information rows and omitting seconds. */
export function trainRouteSummary(train: Train): string {
  const rows = train.TimetableRows.filter(row => !row.IsInfoRow);
  const first = rows[0], last = rows.at(-1);
  const time = (value?: string) => {
    const match = value?.trim().match(/^(\d{1,2}):(\d{1,2})(?::|$)/);
    return match ? `${match[1].padStart(2, '0')}:${match[2].padStart(2, '0')}` : '--:--';
  };
  return `${plainText(first?.StationName) || '—'}(${time(first?.Departure || first?.Arrive)}) ~ ${plainText(last?.StationName) || '—'}(${time(last?.Arrive || last?.Departure)})`;
}

/** Render text from the source safely, including MAUI-style rich text markup. */
export function plainText(value?: string): string {
  return (value ?? '')
    .replace(/<br\s*\/?\s*>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/\[(?:\/?(?:b|i|u|size|color))[^\]]*\]/gi, '')
    .trim();
}

export * from './sync';
export * from './location';
