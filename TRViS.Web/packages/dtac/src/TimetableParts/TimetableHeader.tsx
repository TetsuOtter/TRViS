import { HeaderMarkerButton } from './MarkerButton';

export function TimetableHeader() {
  return <thead><tr><th>運転<br />時分</th><th>停車場名</th><th className="arrival"><span className="arrival-badge">着</span></th><th><span className="departure-heading">発  (通)</span></th><th>着線<br />発線</th><th>制限<br />速度</th><th>記事</th><th><HeaderMarkerButton /></th></tr></thead>;
}
