import { useState } from 'react';
import type { RendererProps } from './types';
import { PageHeader } from './TimetableParts/PageHeader';
import { TrainInfo_BeforeDeparture } from './TimetableParts/TrainInfo_BeforeDeparture';
import { BeforeDeparture_AfterArrive } from './TimetableParts/BeforeDeparture_AfterArrive';
import { VerticalTimetableView } from './TimetableParts/VerticalTimetableView';
import { AfterRemarks } from './TimetableParts/AfterRemarks';

export function VerticalTimetable(props: RendererProps) {
  const [headerOpen, setHeaderOpen] = useState(false);
  const [remarksOpen, setRemarksOpen] = useState(false);
  return <div className={`trvis-vertical ${headerOpen ? 'header-open' : 'header-closed'} ${remarksOpen ? 'remarks-open' : 'remarks-closed'}`}>
    <div className="trvis-vertical-body"><div className="trvis-vertical-content">
    <PageHeader {...props} headerOpen={headerOpen} onToggleHeader={() => setHeaderOpen(!headerOpen)} />
    <TrainInfo_BeforeDeparture {...props} />
    <BeforeDeparture_AfterArrive {...props} />
    <VerticalTimetableView {...props} />
    </div></div>
    <AfterRemarks {...props} remarksOpen={remarksOpen} onToggleRemarks={() => setRemarksOpen(!remarksOpen)} />
  </div>;
}
