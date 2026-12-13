import type { RendererProps } from '../types';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { RichText } from '../PageParts/RichText';
import { TimetableHeader } from './TimetableHeader';
import { VerticalTimetableRow } from './VerticalTimetableRow';

function subscribeColumns(update: () => void) {
  const narrowColumns = window.matchMedia('(max-width:567px)');
  const hiddenLimit = window.matchMedia('(max-width:735px)');
  narrowColumns.addEventListener('change', update);
  hiddenLimit.addEventListener('change', update);
  return () => {
    narrowColumns.removeEventListener('change', update);
    hiddenLimit.removeEventListener('change', update);
  };
}
const infoColumnCount = () => window.matchMedia('(max-width:567px)').matches ? 4 : window.matchMedia('(max-width:735px)').matches ? 5 : 6;

export function VerticalTimetableView({ train, work, group, currentRowId, onSelectTrain, operationActive, locationActive }: RendererProps) {
  const infoColumns = useSyncExternalStore(subscribeColumns, infoColumnCount, () => 6);
  const scroll = useRef<HTMLDivElement>(null);
  const [extraRows, setExtraRows] = useState(2);
  useEffect(() => {
    const element = scroll.current!;
    const update = () => {
      element.style.setProperty('--timetable-width', `${element.querySelector('table')?.clientWidth ?? element.clientWidth}px`);
      const rowAreaHeight = element.clientHeight - (element.querySelector('thead')?.clientHeight ?? 65);
      setExtraRows(window.innerWidth <= 650 || window.innerHeight <= 500 ? 1 + Number(Boolean(train.AfterArrive)) + Number(Boolean(train.NextTrainId)) : Math.max(2, Math.ceil(rowAreaHeight / 65) - 2));
    };
    const observer = new ResizeObserver(update);
    observer.observe(element);
    update();
    element.scrollTop = 0;
    element.closest('.trvis-vertical-content')?.scrollTo(0, 0);
    return () => observer.disconnect();
  }, [train]);
  const rows = train.TimetableRows;
  const [manual, setManual] = useState<{ train: string; row: string; between: boolean } | null>(null);
  const lastTap = useRef({ row: '', time: 0 });
  useEffect(() => { if (!operationActive) setManual(null); }, [operationActive]);
  useEffect(() => { if (operationActive && locationActive && currentRowId) setManual({ train: train.Id, row: currentRowId, between: false }); }, [train.Id, currentRowId, operationActive, locationActive]);
  const selected = operationActive ? manual?.train === train.Id ? manual : { train: train.Id, row: rows.find(row => !row.IsInfoRow)?.Id, between: false } : null;
  const markerRow = selected?.row;
  const between = selected?.between || Boolean(locationActive && !currentRowId && manual?.train === train.Id);
  useEffect(() => {
    const content = scroll.current;
    if (!content || !markerRow) return;
    const table = content.querySelector('table');
    const rowElements = Array.from(table?.tBodies[0]?.rows ?? []);
    const index = rowElements.findIndex(row => row.dataset.rowId === markerRow);
    if (index < 0) return;
    // Phone/Split View scrolls the outer content; wider views scroll only the table.
    let viewport: HTMLElement | null = content;
    while (viewport && !/^(auto|scroll)$/.test(getComputedStyle(viewport).overflowY)) {
      if (viewport.classList.contains('trvis-vertical-content')) return;
      viewport = viewport.parentElement;
    }
    if (!viewport) return;
    const row = rowElements[index].getBoundingClientRect();
    const headerHeight = table?.tHead?.getBoundingClientRect().height ?? 0;
    // MAUI requests (rowIndex - 1) * rowHeight, retaining the preceding row.
    const top = index <= 1 ? 0 : Math.max(0, viewport.scrollTop + row.top - viewport.getBoundingClientRect().top - headerHeight - row.height);
    viewport.scrollTo({ top, left: viewport.scrollLeft, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    const target = viewport;
    return () => { target.scrollTo({ top: target.scrollTop, left: target.scrollLeft, behavior: 'instant' }); };
  }, [group.Id, work.Id, train.Id, markerRow]);
  const selectLocation = (rowId: string) => {
    if (!operationActive) return;
    if (locationActive) {
      const now = Date.now(); const previous = lastTap.current; lastTap.current = { row: rowId, time: now };
      if (previous.row !== rowId || now - previous.time > 500) return;
      lastTap.current = { row: '', time: 0 };
    }
    const isLast = rows.filter(row => !row.IsInfoRow).at(-1)?.Id === rowId;
    setManual({ train: train.Id, row: rowId, between: !locationActive && !isLast && markerRow === rowId && !between });
  };
  const nextTrain = work.Trains.find(item => item.Id === train.NextTrainId);
  const tail = [
    <span className="after-remarks"><RichText value={train.AfterRemarks} /></span>,
    ...(train.AfterArrive ? [<div className="after-arrive"><b>着後</b><RichText value={train.AfterArrive} /></div>] : []),
    ...(nextTrain ? [<button type="button" className="next-train-button" onClick={() => onSelectTrain?.(nextTrain.Id)}>{Array.from(nextTrain.TrainNumber ?? nextTrain.Id, char => /[!-~]/.test(char) ? String.fromCharCode(char.charCodeAt(0) + 0xfee0) : char).join('\u2009')}の時刻表へ</button>] : []),
  ];
  return <>
    <div className="trvis-table-scroll"><div className="trvis-scroll-content" ref={scroll}><table className="trvis-timetable">
      <TimetableHeader />
      <tbody>{rows.map((row, index) => <VerticalTimetableRow key={`${row.Id}-${index}`} row={row} index={index} trainId={JSON.stringify([group.Id, work.Id, train.Id])} currentRowId={currentRowId} locationState={markerRow === row.Id ? between ? 'between' : 'station' : undefined} onLocationSelect={() => selectLocation(row.Id)} infoColumns={infoColumns} />)}</tbody>
      <tbody className="trvis-tail">{Array.from({ length: Math.max(extraRows, tail.length) }, (_, index) => <tr key={index}><td colSpan={infoColumns + 1 + Number(infoColumns > 4)}>{tail[index]}</td></tr>)}</tbody>
    </table></div></div>
    {rows.length === 0 && <p className="trvis-empty">この列車には時刻表の行がありません。</p>}
  </>;
}
