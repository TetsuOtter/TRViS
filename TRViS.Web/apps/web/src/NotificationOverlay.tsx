import { useLayoutEffect, useRef, useState } from 'react';
import { Icon, RichText } from '@trvis/dtac';
import './notification-overlay.css';

export type Notice = { id: string; title: string; summary?: string; orderNumber: string; issuedAt: string; sender: string; receiver: string; body: string; important: boolean };
export const sampleNotice: Notice = { id: 'vrt-test', title: 'VRT Notice', orderNumber: 'NX-042', issuedAt: '', sender: 'Dispatcher', receiver: 'Crew', body: '[b]Section Notice[/b]: Reduce speed to 25km/h.', important: true };

export function NotificationOverlay({ notice, english, onAcknowledge }: { notice: Notice; english: boolean; onAcknowledge: () => void }) {
  const [open, setOpen] = useState(false);
  const metadata = useRef<HTMLDivElement>(null);
  // Like the MAUI popup, every label column shares the widest label so the colons line up.
  useLayoutEffect(() => {
    const root = metadata.current;
    if (!root) return;
    const labels = [...root.querySelectorAll<HTMLElement>('.notice-label')];
    root.style.setProperty('--notice-label-width', '0px');
    root.style.setProperty('--notice-label-width', `${Math.ceil(Math.max(...labels.map(label => label.scrollWidth)))}px`);
  }, [open, english]);
  const acknowledge = english ? 'Acknowledge' : '受領';
  const body = <><div className="notice-head"><span className="notice-symbol">!</span><div className="notice-message"><div>{notice.title}</div>{notice.important && <small>{english ? 'Important' : '重要'}</small>}</div></div><p className="notice-text"><RichText value={notice.body} /></p></>;
  return <>
    <div className="notification-banner" role="button" tabIndex={0} onClick={() => setOpen(true)} onKeyDown={event => { if (event.key === 'Enter') setOpen(true); }}><span className="notice-circle">!</span><strong>{notice.summary || notice.title}</strong><button type="button" onClick={event => { event.stopPropagation(); onAcknowledge(); }}>{acknowledge}</button><span className="notice-chevron">›</span></div>
    {open && <div className="notification-modal" role="dialog" aria-modal="true" aria-label={notice.title} onClick={() => setOpen(false)}><div className="notification-popup" onClick={event => event.stopPropagation()}>
      <button className="notice-minimize" type="button" aria-label={english ? 'Minimize' : '最小化'} onClick={() => setOpen(false)}><Icon name="minimize" /></button>
      <div className="notice-metadata" ref={metadata}>
        <div className="notice-row"><span className="notice-label">{english ? 'Order No.' : '指令番号'}</span><span className="notice-colon">:</span><span>{notice.orderNumber}</span></div>
        <div className="notice-pair">
          <div className="notice-row"><span className="notice-label">{english ? 'To' : '受信者'}</span><span className="notice-colon">:</span><span>{notice.receiver}</span></div>
          <div className="notice-row"><span className="notice-label">{english ? 'From' : '指令者'}</span><span className="notice-colon">:</span><span>{notice.sender}</span></div>
        </div>
      </div>
      <hr className="notice-rule" />
      <div className="notice-popup-body">{body}</div>
      <button className="notice-popup-ack" type="button" onClick={onAcknowledge}>{acknowledge}</button>
    </div></div>}
  </>;
}
