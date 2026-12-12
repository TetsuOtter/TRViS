export function TimeCell({ value, isPass }: { value?: string; isPass?: boolean }) {
  if (!value) return null;
  if (value === '↓') return <span className="native-time native-pass-arrow" role="img" aria-label="通過"><svg viewBox="0 0 28 28" width="22" height="22"><path fill="red" d="M9,0H19V14H25L14,28L3,14H9Z" /></svg></span>;
  const match = /^(\d*):(\d*):(\d*)$/.exec(value);
  if (!match) return <span className={`native-time native-time-text${isPass ? ' pass-time' : ''}`}>{value}</span>;
  const [, hour, minute, second] = match;
  const main = `${hour ? `${Number(hour) % 24}.` : ''}${minute.padStart(2, '0')}`;
  return <span className={`native-time${isPass ? ' pass-time' : ''}`}><span className="native-time-main">{main}</span><span className="native-time-seconds">{second ? second.padStart(2, '0') : ''}</span></span>;
}
