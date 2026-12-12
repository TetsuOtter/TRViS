import { trainLabel } from '@trvis/core';
import type { RendererProps } from '../types';
import { RichText } from './RichText';

export function Remarks({ train, work }: RendererProps) {
  const sections = [
    ['仕業の注意事項', work.Remarks], ['発車前', train.BeforeDeparture], ['始発時', train.BeginRemarks],
    ['列車情報', train.TrainInfo], ['列車の注意事項', train.Remarks], ['到着後', train.AfterArrive], ['終了時', train.AfterRemarks],
  ].filter((item): item is [string, string] => Boolean(item[1]));
  return <div className="trvis-remarks"><div className="trvis-section-heading"><h2>注意事項</h2><p>{trainLabel(train)}</p></div>
    {sections.length ? sections.map(([heading, value]) => <section key={heading} className="trvis-remark"><h3>{heading}</h3><p><RichText value={value} /></p></section>) : <p className="trvis-empty">注意事項はありません。</p>}
  </div>;
}
