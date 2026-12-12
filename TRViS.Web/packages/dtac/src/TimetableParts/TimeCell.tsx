export function TimeCell({ value }: { value?: string }) {
  if (!value) return null;
  const match = /^(\d*):(\d*):(\d*)$/.exec(value);
  if (!match) return <span className="native-time native-time-text">{value}</span>;
  const [, hour, minute, second] = match;
  const main = `${hour ? `${hour}.` : ''}${minute.padStart(2, '0')}`;
  return <span className="native-time"><span className="native-time-main">{main}</span><span className="native-time-seconds">{second ? second.padStart(2, '0') : ''}</span></span>;
}
