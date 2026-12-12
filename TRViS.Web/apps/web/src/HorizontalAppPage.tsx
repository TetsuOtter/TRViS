import { HorizontalTimetable } from '@trvis/dtac';
import type { Train, Work, WorkGroup } from '@trvis/core';
import './horizontal-app.css';

export function HorizontalAppPage({ train, work, group, darkTheme, onBack, onToggleTheme }: { train: Train; work: Work; group: WorkGroup; darkTheme: boolean; onBack: () => void; onToggleTheme: () => void }) {
  return <div className="horizontal-app-page">
    <header><button type="button" aria-label="戻る" onClick={onBack}><span className="horizontal-theme-icon">{'\ue5c4'}</span></button><strong>{work.Name}</strong><button type="button" aria-label="外観を切り替える" onClick={onToggleTheme}><span className="horizontal-theme-icon">{darkTheme ? '\ue518' : '\ue51c'}</span></button></header>
    <main><HorizontalTimetable train={train} work={work} group={group} /></main>
  </div>;
}
