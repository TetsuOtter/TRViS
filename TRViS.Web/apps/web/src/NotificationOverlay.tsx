import { useState } from 'react';
import { RichText } from '@trvis/dtac';
import './notification-overlay.css';

export type Notice = { id: string; title: string; summary?: string; orderNumber: string; issuedAt: string; sender: string; receiver: string; body: string; important: boolean };
export const sampleNotice: Notice = { id: 'vrt-test', title: 'VRT Notice', orderNumber: 'NX-042', issuedAt: '', sender: 'Dispatcher', receiver: 'Crew', body: 'Section Notice: Reduce speed to 25km/h.', important: true };

export function NotificationOverlay({ notice, english, onAcknowledge }: { notice: Notice; english: boolean; onAcknowledge: () => void }) {
  const [open, setOpen] = useState(false);
  const acknowledge = english ? 'Acknowledge' : '受領';
  const body = <><span className="notice-symbol">!</span><div className="notice-message"><div>{notice.title}</div>{notice.important && <small>{english ? 'Important' : '重要'}</small>}<p><RichText value={notice.body} /></p></div></>;
  return <>
    <div className="notification-banner" role="button" tabIndex={0} onClick={() => setOpen(true)} onKeyDown={event => { if (event.key === 'Enter') setOpen(true); }}><span className="notice-circle">!</span><strong>{notice.summary || notice.title}</strong><button type="button" onClick={event => { event.stopPropagation(); onAcknowledge(); }}>{acknowledge}</button><span className="notice-chevron">›</span></div>
    {open && <div className="notification-modal" role="dialog" aria-modal="true" aria-label={notice.title} onClick={() => setOpen(false)}><div className="notification-popup" onClick={event => event.stopPropagation()}><div className="notice-metadata"><span>{english ? 'Order number' : '指令番号'}：{notice.orderNumber}</span><span>{english ? 'Issued at' : '発信者'}：{notice.receiver}</span><span>{english ? 'Sender' : '指令者'}：{notice.sender}</span></div><div className="notice-popup-body">{body}</div><button className="notice-popup-ack" type="button" onClick={onAcknowledge}>{acknowledge}</button></div></div>}
  </>;
}
