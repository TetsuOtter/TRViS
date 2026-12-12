import type { TimetableRenderer } from './types';
import { VerticalTimetable } from './VerticalStylePage';
import { HakoDiagram } from './HakoParts/DiagramView';
import { HorizontalTimetable } from './HorizontalTimetablePage';
import { Remarks } from './PageParts/Remarks';

export const defaultRenderers: readonly TimetableRenderer[] = [
  { id: 'vertical', label: '時刻表', Component: VerticalTimetable },
  { id: 'hako', label: '簡易ハコ', Component: HakoDiagram },
  { id: 'horizontal', label: '横型時刻表', Component: HorizontalTimetable, isAvailable: ({ work }) => Boolean(work.ETrainTimetableContent) },
  { id: 'remarks', label: '注意事項', Component: Remarks },
];
