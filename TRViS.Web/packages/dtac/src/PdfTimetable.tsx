import { useEffect, useRef, useState } from 'react';
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
GlobalWorkerOptions.workerSrc = workerUrl;
const clamp = (value: number) => Math.max(0.5, Math.min(5, value));
export function PdfTimetable({ content, title }: { content: string; title: string }) {
  const host = useRef<HTMLDivElement>(null);
  const pages = useRef<HTMLDivElement>(null);
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
  const [error, setError] = useState('');
  const [zoom, setZoom] = useState(1);
  const zoomRef = useRef(zoom); zoomRef.current = zoom;
  const [rendered, setRendered] = useState(false);
  useEffect(() => {
    setError(''); setDocument(null); setRendered(false); setZoom(1); pages.current?.replaceChildren();
    let disposed = false;
    let task: ReturnType<typeof getDocument> | undefined;
    try {
      const data = Uint8Array.from(atob(content), char => char.charCodeAt(0));
      const assets = new URL('./pdfjs/', window.document.baseURI).href;
      task = getDocument({ data, cMapUrl: `${assets}cmaps/`, cMapPacked: true, standardFontDataUrl: `${assets}standard_fonts/`, wasmUrl: `${assets}wasm/` });
      void task.promise.then(pdf => { if (!disposed) setDocument(pdf); }).catch(cause => { if (!disposed) setError(`PDFを読み込めませんでした: ${String(cause)}`); });
    } catch (cause) { setError(`PDFを読み込めませんでした: ${String(cause)}`); }
    return () => { disposed = true; void task?.destroy(); };
  }, [content]);
  useEffect(() => {
    const viewport = host.current!, element = pages.current!;
    let active = false, startDistance = 0, startZoom = 1, nextZoom = 1;
    let anchorX = 0, anchorY = 0, pointX = 0, pointY = 0;
    let wheelTimer: ReturnType<typeof setTimeout> | undefined;
    const begin = (x: number, y: number) => {
      const rect = viewport.getBoundingClientRect();
      active = true; startZoom = zoomRef.current; nextZoom = startZoom;
      pointX = Number.isFinite(x) ? x - rect.left : rect.width / 2; pointY = Number.isFinite(y) ? y - rect.top : rect.height / 2;
      anchorX = (viewport.scrollLeft + pointX) / startZoom; anchorY = (viewport.scrollTop + pointY) / startZoom;
    };
    const preview = (value: number) => {
      nextZoom = clamp(value); element.style.transformOrigin = '0 0'; element.style.transform = `scale(${nextZoom / zoomRef.current})`;
      viewport.scrollLeft = anchorX * nextZoom - pointX; viewport.scrollTop = anchorY * nextZoom - pointY;
    };
    const finish = () => { if (!active) return; active = false; setZoom(nextZoom); };
    const distance = (touches: TouchList) => Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
    const touchStart = (event: TouchEvent) => {
      if (event.touches.length !== 2 || 'GestureEvent' in window) return;
      event.preventDefault(); startDistance = distance(event.touches);
      begin((event.touches[0].clientX + event.touches[1].clientX) / 2, (event.touches[0].clientY + event.touches[1].clientY) / 2);
    };
    const touchMove = (event: TouchEvent) => { if (active && event.touches.length === 2 && !('GestureEvent' in window)) { event.preventDefault(); preview(startZoom * distance(event.touches) / Math.max(1, startDistance)); } };
    const touchEnd = (event: TouchEvent) => { if (event.touches.length < 2 && !('GestureEvent' in window)) finish(); };
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return;
      event.preventDefault(); if (!active) begin(event.clientX, event.clientY);
      preview(nextZoom * Math.exp(-event.deltaY * 0.01));
      clearTimeout(wheelTimer); wheelTimer = setTimeout(finish, 120);
    };
    type Gesture = Event & { clientX: number; clientY: number; scale: number };
    const gestureStart = (event: Event) => { event.preventDefault(); const gesture = event as Gesture; begin(gesture.clientX, gesture.clientY); };
    const gestureMove = (event: Event) => { event.preventDefault(); if (active) preview(startZoom * (event as Gesture).scale); };
    viewport.addEventListener('touchstart', touchStart, { passive: false }); viewport.addEventListener('touchmove', touchMove, { passive: false });
    viewport.addEventListener('touchend', touchEnd); viewport.addEventListener('touchcancel', touchEnd);
    viewport.addEventListener('wheel', wheel, { passive: false });
    viewport.addEventListener('gesturestart', gestureStart); viewport.addEventListener('gesturechange', gestureMove); viewport.addEventListener('gestureend', finish);
    return () => {
      clearTimeout(wheelTimer); viewport.removeEventListener('touchstart', touchStart); viewport.removeEventListener('touchmove', touchMove);
      viewport.removeEventListener('touchend', touchEnd); viewport.removeEventListener('touchcancel', touchEnd); viewport.removeEventListener('wheel', wheel);
      viewport.removeEventListener('gesturestart', gestureStart); viewport.removeEventListener('gesturechange', gestureMove); viewport.removeEventListener('gestureend', finish);
    };
  }, []);
  useEffect(() => {
    if (!document || !host.current || !pages.current) return;
    const viewportHost = host.current, element = pages.current;
    let cancelled = false, generation = 0, stopRender = () => {};
    const render = async () => {
      const current = ++generation;
      stopRender(); const renders: { cancel: () => void }[] = []; stopRender = () => renders.forEach(task => task.cancel());
      const scroll = { left: viewportHost.scrollLeft, top: viewportHost.scrollTop };
      setRendered(false); element.style.transform = ''; element.replaceChildren();
      try {
        for (let index = 1; index <= document.numPages; index++) {
          const page = await document.getPage(index);
          if (cancelled || current !== generation) return;
          const natural = page.getViewport({ scale: 1 });
          const scale = Math.max(0.1, viewportHost.clientWidth / natural.width) * zoom;
          const viewport = page.getViewport({ scale });
          const canvas = window.document.createElement('canvas');
          canvas.setAttribute('aria-label', `${title} ${index} / ${document.numPages}ページ`); canvas.setAttribute('role', 'img');
          const density = Math.min(window.devicePixelRatio || 1, Math.sqrt(8_000_000 / (viewport.width * viewport.height)));
          canvas.width = Math.ceil(viewport.width * density); canvas.height = Math.ceil(viewport.height * density);
          canvas.style.width = `${viewport.width}px`; canvas.style.height = `${viewport.height}px`; element.append(canvas);
          const task = page.render({ canvas, viewport, transform: [density, 0, 0, density, 0, 0] }); renders.push(task); await task.promise;
        }
        if (!cancelled && current === generation) { viewportHost.scrollLeft = scroll.left; viewportHost.scrollTop = scroll.top; setRendered(true); }
      } catch (cause) { if (!cancelled && current === generation && (cause as Error).name !== 'RenderingCancelledException') setError(`PDFを表示できませんでした: ${String(cause)}`); }
    };
    let previousWidth = 0;
    const observer = new ResizeObserver(() => { if (viewportHost.clientWidth !== previousWidth) { previousWidth = viewportHost.clientWidth; void render(); } });
    observer.observe(viewportHost);
    return () => { cancelled = true; generation++; stopRender(); observer.disconnect(); };
  }, [document, zoom, title]);
  return <div className="pdf-timetable" data-rendered={rendered} data-zoom={zoom}>
    {error && <p role="alert">{error}</p>}
    <div ref={host} className="pdf-pages" tabIndex={0} aria-label={title}><div ref={pages} className="pdf-page-stack" /></div>
  </div>;
}
