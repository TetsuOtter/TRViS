import { Icon } from '../Icon';
import { createContext, useContext, useState, type ReactNode } from 'react';

export function safeColor(value?: string): string | undefined {
  return value && /^[\da-f]{6}$/i.test(value) ? `#${value}` : undefined;
}

export function markerTextColor(color?: string): string {
  const hex = safeColor(color)?.slice(1);
  if (!hex) return 'inherit';
  const [r, g, b] = [0, 2, 4].map(offset => parseInt(hex.slice(offset, offset + 2), 16));
  return (r * 299 + g * 587 + b * 114) / 1000 >= 128 ? '#000' : '#fff';
}

type Mark = { color?: string; text?: string };
const MarkerContext = createContext({ active: false, marks: {} as Record<string, Mark>, toggle: () => {}, apply: (_key: string, _mark: Mark) => {} });
export const useMarkers = () => useContext(MarkerContext);
const colors = [['赤', 'F04020'], ['緑', '40F020'], ['青', '2040F0'], ['黄', 'F0F040'], ['茶', '804020']];

export function MarkerProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(false);
  const [open, setOpen] = useState(false);
  const [color, setColor] = useState('F04020');
  const [text, setText] = useState('');
  const [marks, setMarks] = useState<Record<string, Mark>>({});
  return <MarkerContext.Provider value={{ active, marks, toggle: () => { setActive(!active); setOpen(!active); }, apply: (key, current) => setMarks(previous => ({ ...previous, [key]: current.color ? {} : { color, text } })) }}>
    {children}
    {open && <div className="trvis-popover-backdrop" onClick={() => setOpen(false)}><section role="dialog" aria-label="マーカー設定" className="marker-picker" onClick={event => event.stopPropagation()}>
      <button type="button" onClick={() => setOpen(false)}>閉じる</button>
      <div className="marker-options"><div>{colors.map(([name, value]) => <button type="button" key={value} aria-pressed={color === value} onClick={() => setColor(value)} style={{ background: safeColor(value), color: markerTextColor(value) }}>{name}</button>)}</div>
        <div>{['', '停車', '徐行', '両数', '規制', '時変', '合図'].map(value => <button type="button" key={value} aria-pressed={text === value} onClick={() => setText(value)}>{value || '文字なし'}</button>)}</div></div>
    </section></div>}
  </MarkerContext.Provider>;
}

export function MarkerButton({ text, color, onClick, disabled = true }: { text: string; color?: string; onClick?: () => void; disabled?: boolean }) {
  let width = 0;
  let label = '';
  for (const { segment } of new Intl.Segmenter('ja', { granularity: 'grapheme' }).segment(text)) {
    const characterWidth = /^[\p{Lo}\p{So}\p{Po}]/u.test(segment) ? 2 : 1;
    if (width + characterWidth > 4) break;
    width += characterWidth;
    label += segment;
  }
  return <button type="button" className="marker" aria-label={`行マーカー${text ? ` ${text}` : ''}`} disabled={disabled} onClick={onClick} style={{ backgroundColor: safeColor(color), color: markerTextColor(color) }}>{label}</button>;
}

export function HeaderMarkerButton() {
  const marker = useMarkers();
  return <button type="button" className="native-header-marker" aria-label="マーカー" aria-pressed={marker.active} onClick={marker.toggle}><span>ﾏｰｶｰ</span><span className="trvis-material-icon"><Icon name="marker" /></span></button>;
}
