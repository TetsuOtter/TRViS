import type { RendererProps } from '../types';
import { OpenCloseButton } from '../OpenCloseButton';
import { HorizontalTimetableButton } from './HorizontalTimetableButton';
import { StartEndRunButton } from './StartEndRunButton';
import { LocationServiceButton } from './LocationServiceButton';

export function PageHeader(props: RendererProps & { headerOpen: boolean; onToggleHeader: () => void }) {
  const { work, headerOpen, onToggleHeader } = props;
  return <div className="trvis-native-controls">
    <span className="trvis-affect-date">行路施行日<br />{work.AffectDate ? `${work.AffectDate.slice(0, 4)}年${Number(work.AffectDate.slice(4, 6))}月${Number(work.AffectDate.slice(6, 8))}日` : '—'}</span>
    <HorizontalTimetableButton {...props} />
    <StartEndRunButton {...props} />
    <LocationServiceButton {...props} />
    <OpenCloseButton open={headerOpen} onToggle={onToggleHeader} label="列車情報" />
  </div>;
}
