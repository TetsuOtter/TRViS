import type { RendererProps } from '../types';
import { WithRemarksView } from '../PageParts/WithRemarksView';

export function AfterRemarks({ train, remarksOpen, onToggleRemarks }: RendererProps & { remarksOpen: boolean; onToggleRemarks: () => void }) {
  return <WithRemarksView variant="timetable" value={train.Remarks} open={remarksOpen} onToggle={onToggleRemarks} />;
}
