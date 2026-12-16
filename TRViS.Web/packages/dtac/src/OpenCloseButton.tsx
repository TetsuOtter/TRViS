import { Icon, type IconName } from './Icon';

interface Props {
  open: boolean;
  onToggle: () => void;
  label: string;
  iconWhenOpen?: IconName;
  iconWhenClosed?: IconName;
}

export function OpenCloseButton({ open, onToggle, label, iconWhenOpen = 'expandLess', iconWhenClosed = 'expandMore' }: Props) {
  return <button className="native-open-toggle" type="button" aria-label={`${label}を${open ? '閉じる' : '開く'}`} onClick={onToggle}>
    <span aria-hidden="true"><Icon name={open ? iconWhenOpen : iconWhenClosed} /></span>
  </button>;
}
