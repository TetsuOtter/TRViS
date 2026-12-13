import type { TimetableRow } from '@trvis/core';
import { displayTime, driveTime, nativeStationName, plainText } from '@trvis/core';
import { TimeCell } from './TimeCell';
import { MarkerButton, safeColor, useMarkers } from './MarkerButton';
import { RichText } from '../PageParts/RichText';
import type { CSSProperties } from 'react';

interface Props {
  row: TimetableRow;
  index: number;
  currentRowId?: string;
  locationState?: 'station' | 'between';
  onLocationSelect?: () => void;
  infoColumns: number;
  trainId: string;
}

export function VerticalTimetableRow({ row, index, currentRowId, locationState, onLocationSelect, infoColumns, trainId }: Props) {
  const markers = useMarkers();
  const markerKey = JSON.stringify([trainId, row.Id]);
  const mark = markers.marks[markerKey] ?? { color: row.MarkerColor, text: row.MarkerText };
  const classes = [
    row.IsPass && 'pass',
    row.IsOperationOnlyStop && 'operation',
    row.IsInfoRow && 'info',
    row.Id === currentRowId && 'current',
    locationState && `location-${locationState}`,
  ].filter(Boolean).join(' ');
  const driveMinutes = row.DriveTime_MM == null ? '' : String(row.DriveTime_MM).length > 2 ? '**' : row.DriveTime_MM;
  const driveSeconds = row.DriveTime_SS == null ? '' : String(row.DriveTime_SS);
  const limits = [row.RunInLimit, row.RunOutLimit].filter(value => value != null).join(' / ');

  const markerColor = safeColor(mark.color);
  const stationName = plainText(row.StationName);
  const trackName = plainText(row.TrackName);
  const longestTrackLine = Math.max(1, ...trackName.split(/\r?\n/).map(line => [...line].length));
  const trackScale = Math.min(1, 2 / longestTrackLine);
  if (row.IsInfoRow) return <tr key={`${row.Id}-${index}`} data-row-id={row.Id} className={classes}>
    <td className="drive-time" />
    <th scope="row" colSpan={infoColumns} className="info-text"><RichText value={row.StationName} /></th>
    <td />
  </tr>;
  return <tr key={`${row.Id}-${index}`} data-row-id={row.Id} className={classes} onClick={event => { if (!(event.target as HTMLElement).closest('button')) onLocationSelect?.(); }} style={markerColor ? { '--row-marker-color': markerColor } as CSSProperties : undefined}>
    <td className="drive-time">
      {locationState && <span className="location-marker-box" role="img" aria-label={locationState === 'between' ? '現在位置（駅間）' : '現在位置（駅）'} />}
      <span className="standard-drive-time">{driveTime(row)}</span>
      <span className="native-drive-time"><b>{driveMinutes}</b><small>{driveSeconds.length === 1 ? `  ${driveSeconds}` : driveSeconds}</small></span>
    </td>
    <th scope="row"><span className="station-name" style={[...stationName].length >= 4 && !/[\[<]/.test(row.StationName) ? { fontSize: 28 } : undefined}>{/[\[<]/.test(row.StationName) ? <RichText value={row.StationName} /> : nativeStationName(stationName)}</span></th>
    <td className="time arrival">
      <span className="standard-time">{displayTime(row.Arrive)}</span>
      <TimeCell value={row.Arrive} isPass={row.IsPass} />
      {row.HasBracket && <><span className="native-bracket open">(</span><span className="native-bracket close">)</span></>}
      {row.IsOperationOnlyStop && !row.HasBracket && <span className="native-bracket open">[</span>}
    </td>
    <td className="time departure">
      <span className="standard-time">{row.IsPass && <small>通過 </small>}{displayTime(row.Departure)}</span>
      {row.IsLastStop ? <span className="native-last-stop" role="img" aria-label="終着" /> : <TimeCell value={row.Departure} isPass={row.IsPass} />}
      {row.IsOperationOnlyStop && <span className="native-bracket close">]</span>}
    </td>
    <td><span className={`track-name${trackName.includes('\n') ? ' multiline' : ''}${row.TrackName?.startsWith('<') ? ' html-track' : ''}`} style={{ '--track-scale': trackScale } as CSSProperties}><RichText value={row.TrackName} /></span></td>
    <td className="limit">
      <span className="standard-limit">{limits}</span>
      <span className="native-limit"><span>{row.RunInLimit ?? ''}</span><span>{row.RunOutLimit ?? ''}</span></span>
    </td>
    <td className="remarks-cell"><RichText value={row.Remarks} /></td>
    <td>{(markers.active || mark.color) && <MarkerButton text={plainText(mark.text)} color={mark.color} disabled={!markers.active} onClick={() => markers.apply(markerKey, mark)} />}</td>
  </tr>;
}
