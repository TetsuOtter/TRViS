import { useEffect, useRef, useState } from 'react';
import type { IScannerControls } from '@zxing/browser';
import { isTrvisLink } from './loadFromServer';
import './scan-qr.css';

export function ScanQrDialog({ english, onClose, onAccepted }: { english: boolean; onClose: () => void; onAccepted: (value: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const accept = useRef(onAccepted); accept.current = onAccepted;
  const [error, setError] = useState('');
  useEffect(() => {
    let disposed = false, handled = false;
    let stream: MediaStream | undefined;
    let controls: IScannerControls | undefined;
    void (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error(english ? 'Camera access requires HTTPS or localhost and a supported browser.' : 'カメラを使用するにはHTTPSまたはlocalhostと、対応ブラウザーが必要です。');
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        if (disposed) { stream.getTracks().forEach(track => track.stop()); return; }
        const { BrowserQRCodeReader } = await import('@zxing/browser');
        if (disposed) { stream.getTracks().forEach(track => track.stop()); return; }
        controls = await new BrowserQRCodeReader().decodeFromStream(stream, video.current!, (result, _error, scanner) => {
          const value = result?.getText();
          if (disposed || handled || !value || !isTrvisLink(value)) return;
          handled = true; scanner.stop(); stream?.getTracks().forEach(track => track.stop());
          accept.current(value.trim());
        });
        if (disposed) controls.stop();
      } catch (cause) { if (!disposed) setError(cause instanceof Error && cause.name === 'NotAllowedError' ? (english ? 'Allow camera access in your browser to scan QR codes.' : 'QRコードを読み取るには、ブラウザーでカメラの使用を許可してください。') : cause instanceof Error ? cause.message : String(cause)); }
    })();
    return () => { disposed = true; controls?.stop(); stream?.getTracks().forEach(track => track.stop()); };
  }, []);
  return <div className="scan-qr-dialog" role="dialog" aria-modal="true" aria-label={english ? 'Scan QR code' : 'QRコードをスキャン'}>
    <header><h2>{english ? 'Scan QR code' : 'QRコードをスキャン'}</h2><button type="button" onClick={onClose} aria-label={english ? 'Close' : '閉じる'}>×</button></header>
    <p>{english ? 'Scan a TRViS AppLink QR code.' : 'TRViS AppLinkのQRコードを読み取ってください。'}</p>
    <video ref={video} autoPlay muted playsInline aria-label={english ? 'Camera preview' : 'カメラプレビュー'} />
    {error && <p role="alert">{error}</p>}
  </div>;
}
