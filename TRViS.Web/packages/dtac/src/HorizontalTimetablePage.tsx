import type { RendererProps } from './types';
import { PdfTimetable } from './PdfTimetable';

export function HorizontalTimetable({ work }: RendererProps) {
  const content = work.ETrainTimetableContent;
  const kind = work.ETrainTimetableContentType;
  if (!content) return <p className="trvis-empty">横型時刻表がありません。</p>;
  if (kind === 2 || kind === 4) {
    const mime = kind === 2 ? 'image/png' : 'image/jpeg';
    return <div className="trvis-attachment"><img alt={`${work.Name} の横型時刻表`} src={`data:${mime};base64,${content}`} /></div>;
  }
  if (kind === 3) return <PdfTimetable content={content} title={`${work.Name} の横型時刻表`} />;
  if (kind === 1) {
    try {
      const decoded = /^https?:/.test(content) ? content : new TextDecoder().decode(Uint8Array.from(atob(content), character => character.charCodeAt(0)));
      const url = new URL(decoded);
      if (['http:', 'https:'].includes(url.protocol)) return <div className="trvis-attachment"><iframe src={url.href} title={`${work.Name} の横型時刻表`} sandbox="allow-scripts" referrerPolicy="no-referrer" allow="camera 'none'; microphone 'none'; geolocation 'none'; clipboard-read 'none'; clipboard-write 'none'" /></div>;
    } catch { /* Invalid URLs are displayed below. */ }
  }
  return <p className="trvis-empty">この横型時刻表の形式は表示できません。</p>;
}
