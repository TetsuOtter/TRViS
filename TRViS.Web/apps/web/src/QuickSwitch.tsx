import { useEffect, useState } from 'react';
import { plainText, trainLabel, type WorkGroup } from '@trvis/core';
import './quick-switch.css';

export function QuickSwitch({ groups, groupId, workId, onGroup, onWork, onTrain, onClose }: {
  groups: WorkGroup[]; groupId: string; workId: string;
  onGroup: (id: string) => void; onWork: (id: string) => void;
  onTrain: (groupId: string, workId: string, trainId: string) => void; onClose: () => void;
}) {
  const [tab, setTab] = useState('WorkGroup');
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState('prefix');
  useEffect(() => {
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [onClose]);
  const group = groups.find(item => item.Id === groupId);
  const results = groups.flatMap(group => group.Works.flatMap(work => work.Trains.map(train => ({ group, work, train })))).filter(({ train }) => {
    if (!query) return false;
    const q = query.normalize('NFKC').toLowerCase();
    const label = trainLabel(train).normalize('NFKC').toLowerCase();
    const candidate = /^\d+$/.test(q) ? label.replace(/\D/g, '') : label;
    return mode === 'exact' ? candidate === q : mode === 'contains' ? candidate.includes(q) : candidate.startsWith(q);
  });
  return <div className="quick-switch-backdrop" onClick={onClose}><section role="dialog" aria-modal="true" aria-label="QuickSwitch" className="quick-switch" onClick={event => event.stopPropagation()}>
    <div className="quick-switch-top"><div role="tablist" aria-label="切り替え対象">{['WorkGroup', 'Work', 'Search'].map(value => <button type="button" role="tab" key={value} aria-selected={tab === value} onClick={() => setTab(value)}>{value}</button>)}</div><button type="button" aria-label="QuickSwitchを閉じる" onClick={onClose}>×</button></div>
    {tab === 'WorkGroup' && <div className="quick-switch-list">{groups.map(item => <button type="button" key={item.Id} aria-pressed={item.Id === groupId} onClick={() => { onGroup(item.Id); setTab('Work'); }}>{item.Name}</button>)}</div>}
    {tab === 'Work' && <div className="quick-switch-list">{group?.Works.map(item => <button type="button" key={item.Id} aria-pressed={item.Id === workId} onClick={() => onWork(item.Id)}>{item.Name}</button>)}</div>}
    {tab === 'Search' && <div className="quick-switch-search"><input aria-label="列車番号" placeholder="列車番号" inputMode="numeric" value={query} onChange={event => setQuery(event.target.value)} />
      <div className="quick-switch-modes">{[['prefix', '前方一致'], ['contains', '中間一致'], ['exact', '完全一致']].map(([value, label]) => <label key={value}><input type="radio" name="train-match" value={value} checked={mode === value} onChange={() => setMode(value)} />{label}</label>)}</div>
      <div className="quick-switch-results"><div className="quick-switch-list">{results.map(({ group, work, train }) => <button type="button" key={JSON.stringify([group.Id, work.Id, train.Id])} onClick={() => { onTrain(group.Id, work.Id, train.Id); onClose(); }}><strong>{trainLabel(train)}</strong><small>{work.Name}</small><span>{plainText(train.TimetableRows[0]?.StationName)} → {plainText(train.TimetableRows.at(-1)?.StationName)}</span></button>)}{query && !results.length && <p>該当する列車はありません。</p>}</div>
        <div className="quick-switch-keypad">{['1','2','3','4','5','6','7','8','9','⌫','0','C'].map(value => <button type="button" key={value} onClick={() => setQuery(old => value === 'C' ? '' : value === '⌫' ? old.slice(0, -1) : old + value)}>{value}</button>)}</div>
      </div>
    </div>}
  </section></div>;
}
