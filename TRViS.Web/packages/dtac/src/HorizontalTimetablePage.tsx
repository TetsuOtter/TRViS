import type { RendererProps } from './types';

export function HorizontalTimetable({ work }: RendererProps) {
  const content = work.ETrainTimetableContent;
  const kind = work.ETrainTimetableContentType;
  if (!content) return <p className="trvis-empty">横型時刻表がありません。</p>;
  if (kind === 2 || kind === 4) {
    const mime = kind === 2 ? 'image/png' : 'image/jpeg';
    return <div className="trvis-attachment"><img alt={`${work.Name} の横型時刻表`} src={`data:${mime};base64,${content}`} /></div>;
  }
  if (kind === 3) return <div className="trvis-attachment"><iframe title={`${work.Name} の横型時刻表`} src={`data:application/pdf;base64,${content}`} /></div>;
  if (kind === 1) {
    try {
      const url = atob(content);
      if (new URL(url).protocol === 'https:') return <div className="trvis-attachment-link"><p>横型時刻表は外部サイトにあります。</p><a href={url} target="_blank" rel="noopener noreferrer">横型時刻表を開く ↗</a></div>;
    } catch { /* Invalid URLs are displayed below. */ }
  }
  return <p className="trvis-empty">この横型時刻表の形式は表示できません。</p>;
}
