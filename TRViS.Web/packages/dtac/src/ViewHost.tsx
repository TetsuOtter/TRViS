import { useState } from 'react';
import type { RendererProps, TimetableRenderer } from './types';
import { defaultRenderers } from './renderers';
import { TabButton } from './PageParts/TabButton';
import { MarkerProvider } from './TimetableParts/MarkerButton';

export function TimetableViewer({ train, work, group, currentRowId, onStartOperation, onStopOperation, operationActive, onStartLocation, onStopLocation, locationActive, onSelectTrain, onOpenHorizontalTimetable, renderers = defaultRenderers, initialRendererId }: RendererProps & {
  renderers?: readonly TimetableRenderer[];
  initialRendererId?: string;
}) {
  const [selectedId, setSelectedId] = useState(initialRendererId ?? renderers[0]?.id);
  const props = { train, work, group, currentRowId, onStartOperation, onStopOperation, operationActive, onStartLocation, onStopLocation, locationActive, onSelectRenderer: setSelectedId, onSelectTrain, onOpenHorizontalTimetable };
  const available = renderers.filter(renderer => renderer.isAvailable?.(props) ?? true);
  const active = available.find(renderer => renderer.id === selectedId) ?? available[0];
  if (!active) return <p className="trvis-empty">この列車に対応する表示形式がありません。</p>;
  const Content = active.Component;
  return <MarkerProvider><div className="trvis-viewer">
    <div className="trvis-tabs" role="tablist" aria-label="時刻表の表示形式">
      {available.map(renderer => <TabButton key={renderer.id} renderer={renderer} active={renderer.id === active.id} onClick={() => setSelectedId(renderer.id)} />)}
      <button className="trvis-native-affix" type="button" disabled aria-label="行路添付">行路添付</button>
    </div>
    <div role="tabpanel" aria-label={active.label}><Content {...props} /></div>
  </div></MarkerProvider>;
}
