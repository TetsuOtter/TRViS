import type { RendererProps } from '../types';
import { TimetableHeader } from './TimetableHeader';
import { VerticalTimetableRow } from './VerticalTimetableRow';

export function VerticalTimetableView({ train, currentRowId }: RendererProps) {
  const rows = train.TimetableRows;
  return <>
    <div className="trvis-table-scroll"><table className="trvis-timetable">
      <TimetableHeader />
      <tbody>{rows.map((row, index) => <VerticalTimetableRow key={`${row.Id}-${index}`} row={row} index={index} currentRowId={currentRowId} />)}</tbody>
    </table></div>
    {rows.length === 0 && <p className="trvis-empty">この列車には時刻表の行がありません。</p>}
  </>;
}
