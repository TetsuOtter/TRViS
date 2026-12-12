export function safeColor(value?: string): string | undefined {
  return value && /^[\da-f]{6}$/i.test(value) ? `#${value}` : undefined;
}

export function MarkerButton({ text, color }: { text: string; color?: string }) {
  return <span className="marker" style={{ backgroundColor: safeColor(color) }}>{text}</span>;
}

export function HeaderMarkerButton() {
  return <span className="native-header-marker"><span>ﾏｰｶｰ</span><span className="trvis-material-icon">&#xe9a2;</span></span>;
}
