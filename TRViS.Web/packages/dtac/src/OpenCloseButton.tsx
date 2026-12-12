interface Props {
  open: boolean;
  onToggle: () => void;
  label: string;
  iconWhenOpen?: string;
  iconWhenClosed?: string;
}

export function OpenCloseButton({ open, onToggle, label, iconWhenOpen = '\ue5ce', iconWhenClosed = '\ue5cf' }: Props) {
  return <button className="native-open-toggle" type="button" aria-label={`${label}を${open ? '閉じる' : '開く'}`} onClick={onToggle}>
    <span aria-hidden="true">{open ? iconWhenOpen : iconWhenClosed}</span>
  </button>;
}
