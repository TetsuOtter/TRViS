import { OpenCloseButton } from '../OpenCloseButton';
import { RichText } from './RichText';

interface Props {
  value?: string;
  open: boolean;
  onToggle: () => void;
  variant: 'hako' | 'timetable';
}

/** The same remarks control is used by the Hako and timetable renderers. */
export function WithRemarksView({ value, open, onToggle, variant }: Props) {
  return <div className={`trvis-with-remarks ${variant === 'hako' ? 'hako-notes' : 'trvis-native-notes'}`}>
    <h2 className="remarks-heading"><strong>注 意 事 項</strong><OpenCloseButton open={open} onToggle={onToggle} label="注意事項" iconWhenOpen="expandMore" iconWhenClosed="expandLess" /></h2>
    {open && <div className="remarks-content"><RichText value={value} /></div>}
  </div>;
}
