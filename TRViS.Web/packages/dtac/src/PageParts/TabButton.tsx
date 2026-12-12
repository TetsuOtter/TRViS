import type { TimetableRenderer } from '../types';

export function TabButton({ renderer, active, onClick }: { renderer: TimetableRenderer; active: boolean; onClick: () => void }) {
  return <button data-renderer-id={renderer.id} type="button" role="tab" aria-selected={active} className={active ? 'active' : ''} onClick={onClick}>{renderer.label}</button>;
}
