import type { RendererProps } from '../types';

export function HorizontalTimetableButton({ work, onOpenHorizontalTimetable, onSelectRenderer }: Pick<RendererProps, 'work' | 'onOpenHorizontalTimetable' | 'onSelectRenderer'>) {
  if (!work.HasETrainTimetable || work.ETrainTimetableContent == null) return null;
  return <button type="button" className="native-horizontal-button" onClick={() => onOpenHorizontalTimetable ? onOpenHorizontalTimetable() : onSelectRenderer?.('horizontal')}>
    <span className="native-horizontal-label">電車時刻表</span>
  </button>;
}
