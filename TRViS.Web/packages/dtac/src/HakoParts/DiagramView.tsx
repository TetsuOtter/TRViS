import { useLayoutEffect, useRef, useState } from 'react';
import { orderTrains } from '@trvis/core';
import type { Train, TimetableRow } from '@trvis/core';
import type { RendererProps } from '../types';
import { WithRemarksView } from '../PageParts/WithRemarksView';

const spacing = 38;

function endpoints(train: Train): [TimetableRow | undefined, TimetableRow | undefined] {
  const rows = train.TimetableRows.filter(row => !row.IsInfoRow);
  return [rows[0], rows.at(-1)];
}

function time(value?: string): { main: string; seconds: string } | null {
  if (!value) return null;
  const [hour, minute, second] = value.split(':');
  if (!hour || !minute) return null;
  return { main: `${hour.padStart(2, '0')}:${minute.padStart(2, '0')}`, seconds: second ? second.padStart(2, '0') : '' };
}

function TimeText({ value }: { value?: string }) {
  const parsed = time(value);
  if (!parsed) return null;
  return <span className="hako-time">{parsed.main}<small>{parsed.seconds}</small></span>;
}

function BoundaryTime({ value, bracket, left, top, below = false }: { value?: string; bracket?: boolean; left: number; top: number; below?: boolean }) {
  const parsed = time(value);
  if (!parsed) return null;
  return <span className={`hako-boundary-times ${below ? 'below' : 'above'}`} style={{ left, top }}><span className="hako-bracket-slot">{bracket ? '(' : ''}</span><span>{parsed.main}</span><small>{parsed.seconds}</small>{bracket && <span>)</span>}</span>;
}

function VerticalStationName({ name, left }: { name: string; left: number }) {
  const characters = [...name];
  return <span className="hako-vertical-station" style={{ left }}>{characters.map((character, index) => {
    const center = characters.length === 1 ? 50 : 20 + index * 60 / (characters.length - 1);
    return <span key={index} style={{ top: center - 10 }}>{character}</span>;
  })}</span>;
}

function affectDate(value?: string): string {
  if (!value || !/^\d{8}$/.test(value)) return value ?? '';
  return `${Number(value.slice(0, 4))}年${Number(value.slice(4, 6))}月${Number(value.slice(6, 8))}日`;
}

function MobileTrainNumber({ value, selected }: { value: string; selected: boolean }) {
  const match = /^([^\d]+)(\d+)$/.exec(value);
  if (!match) return <>{value}</>;
  if (match[2].length <= 3) return <>{value}</>;
  // MAUI wraps the number within the same word on narrow train buttons.
  const firstDigits = selected ? 2 : 3;
  if (match[2].length <= firstDigits) return <>{value}</>;
  return <>{match[1]}{match[2].slice(0, firstDigits)}<br />{match[2].slice(firstDigits)}</>;
}

export function HakoDiagram({ train, work, group, onSelectTrain }: RendererProps) {
  const [remarksOpen, setRemarksOpen] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const element = host.current!;
    const update = () => setWidth(element.clientWidth);
    const observer = new ResizeObserver(update); observer.observe(element); update();
    return () => observer.disconnect();
  }, []);
  const trains = orderTrains(work.Trains);
  const locations = new Map<string, number>();
  for (const item of trains) {
    const [first, last] = endpoints(item);
    for (const row of [first, last]) if (row && !locations.has(row.StationName)) locations.set(row.StationName, Number(row.Location_m ?? 0));
  }
  const stations = [...locations].sort((a, b) => a[1] - b[1]);
  // HakoDiagramLayoutCalculator: both edge margins are 81px and every
  // turn-back station requires an intervening blank grid line.
  const lineCount = Math.max(0, Math.floor((width - 162) / spacing) + 1);
  const diagram = lineCount >= 5 && stations.length > 0 && stations.length <= Math.floor((lineCount - 1) / 2);
  const step = Math.floor((Math.max(lineCount, 2 * stations.length + 1, 5) - 3) / Math.max(1, stations.length - 1));
  const lineIndex = new Map(stations.map(([name], index) => [name, 1 + index * step]));
  const gridWidth = Math.max(0, (lineCount - 1) * spacing);

  return <div ref={host} data-layout={diagram ? 'diagram' : 'simple'} className={`trvis-hako ${diagram ? 'diagram' : 'simple'} ${remarksOpen ? 'remarks-open' : ''}`}>
    <div className="hako-date"><span className="trvis-affect-date">行路施行日<br />{affectDate(work.AffectDate)}</span><strong>{work.Name}<br />{group.Name}</strong></div>
    <div className="hako-diagram-header"><div className="hako-header-grid" style={{ width: gridWidth }}>{stations.map(([name]) => <VerticalStationName key={name} name={name} left={(lineIndex.get(name) ?? 0) * spacing} />)}</div></div>
    <div className="hako-simple-header"><span>乗<br />務<br />開<br />始</span><span>乗<br />務<br />終<br />了</span></div>
    <div className="hako-watermark" aria-hidden="true" />
    <div className="hako-body">
      <div className="hako-diagram-canvas" style={{ width: gridWidth, minHeight: Math.max(0, 55 + trains.length * 90) }}>
        {Array.from({ length: lineCount }, (_, index) => <i className="hako-grid-line" key={index} style={{ left: index * spacing }} />)}
        {trains.map((item, index) => {
          const [first, last] = endpoints(item);
          if (!first || !last) return null;
          const start = (lineIndex.get(first.StationName) ?? 1) * spacing;
          const end = (lineIndex.get(last.StationName) ?? 1) * spacing;
          const leftToRight = start < end;
          const lineY = 100 + index * 90;
          const desiredButtonX = leftToRight ? start + 19 : start - 19 - 172;
          const edge = (width - gridWidth) / 2;
          const buttonX = Math.max(-edge + 4, Math.min(gridWidth + edge - 176, desiredButtonX));
          const startTimeX = leftToRight ? start - 38 - 98 + 12 : start + 38 - 12;
          const endTimeX = leftToRight ? end + 38 - 12 : end - 38 - 98 + 12;
          return <div className="hako-diagram-row" key={item.Id}>
            <i className="hako-route-line" style={{ left: Math.min(start, end), top: lineY, width: Math.abs(end - start) }} />
            <i className="hako-route-tick" style={{ left: start, top: lineY - 8 }} />
            <i className="hako-route-tick" style={{ left: end, top: lineY }} />
            <button type="button" className={`hako-train-button ${train.Id === item.Id ? 'selected' : ''}`} style={{ left: buttonX, top: lineY - 50 }} onClick={() => onSelectTrain?.(item.Id)}>{item.TrainNumber}</button>
            <BoundaryTime value={first.Arrive} bracket={first.HasBracket} left={startTimeX} top={lineY - 27} />
            <BoundaryTime value={first.Departure} left={startTimeX} top={lineY - 2} below />
            <BoundaryTime value={last.Arrive} bracket={last.HasBracket} left={endTimeX} top={lineY - 27} />
            <BoundaryTime value={last.Departure} left={endTimeX} top={lineY - 2} below />
          </div>;
        })}
      </div>
      <div className="hako-simple-rows">{trains.map(item => {
        const [first, last] = endpoints(item);
        return <div className="hako-simple-row" key={item.Id}>
          <span className="hako-simple-station from">{first?.StationName}<TimeText value={first?.Departure} /></span>
          <div className="hako-simple-route"><button type="button" className={`hako-train-button ${train.Id === item.Id ? 'selected' : ''} ${(item.TrainNumber?.length ?? 0) <= 5 ? 'single-line' : ''}`} onClick={() => onSelectTrain?.(item.Id)}><MobileTrainNumber value={item.TrainNumber ?? ''} selected={train.Id === item.Id} /></button><i /></div>
          <span className="hako-simple-station to">{last?.StationName}<TimeText value={last?.Arrive} /></span>
        </div>;
      })}</div>
    </div>
    <WithRemarksView variant="hako" value={work.Remarks} open={remarksOpen} onToggle={() => setRemarksOpen(!remarksOpen)} />
  </div>;
}
