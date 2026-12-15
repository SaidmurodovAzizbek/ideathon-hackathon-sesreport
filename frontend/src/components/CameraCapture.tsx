import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './bits';

export interface Shot {
  dataUrl: string;
  takenAt: string; // ISO
}

type Props = {
  label: string;
  hint?: string;
  coords?: [number, number] | null;
  onCapture: (s: Shot) => void;
  onClose: () => void;
};

const pad = (n: number) => String(n).padStart(2, '0');
const stampText = (d: Date, c?: [number, number] | null) =>
  `SesReport · ${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` +
  (c ? ` · ${c[0].toFixed(5)}, ${c[1].toFixed(5)}` : '');

/** Kadrga vaqt va lokatsiya shtampini bosadi — rasm jonli olinganini ko'rsatadi */
function drawStamped(src: CanvasImageSource, w: number, h: number, coords?: [number, number] | null): Shot {
  const max = 1280;
  const k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  const x = c.getContext('2d')!;
  x.drawImage(src, 0, 0, c.width, c.height);
  const now = new Date();
  const fs = Math.max(14, Math.round(c.width / 42));
  x.fillStyle = 'rgba(22,19,15,.72)';
  x.fillRect(0, c.height - fs * 2, c.width, fs * 2);
  x.fillStyle = '#f2b31b';
  x.font = `700 ${fs}px ui-monospace, Menlo, monospace`;
  x.textBaseline = 'middle';
  x.fillText(stampText(now, coords), fs * 0.6, c.height - fs);
  return { dataUrl: c.toDataURL('image/jpeg', 0.8), takenAt: now.toISOString() };
}

/**
 * Jonli kamera: getUserMedia orqali video oqim va "shutter" tugmasi.
 * Galereyadan tanlash yo'q. Kamera API ishlamasa — telefonning kamera ilovasini
 * to'g'ridan-to'g'ri ochadigan `capture` input (galereya ko'rsatilmaydi).
 */
export default function CameraCapture({ label, hint, coords, onCapture, onClose }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [state, setState] = useState<'starting' | 'live' | 'failed'>('starting');
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const stop = () => stream.current?.getTracks().forEach((t) => t.stop());
    setState('starting');
    if (!navigator.mediaDevices?.getUserMedia) {
      setState('failed');
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stop();
        stream.current = s;
        if (video.current) {
          video.current.srcObject = s;
          video.current.play().catch(() => {});
        }
        setState('live');
      })
      .catch(() => !cancelled && setState('failed'));
    return () => {
      cancelled = true;
      stop();
    };
  }, [facing]);

  // ESC — yopish
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  const shoot = () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    setFlash(true);
    setTimeout(() => setFlash(false), 180);
    navigator.vibrate?.(30);
    onCapture(drawStamped(v, v.videoWidth, v.videoHeight, coords));
  };

  const fromNativeCamera = async (f?: File) => {
    if (!f) return;
    const url = URL.createObjectURL(f);
    try {
      const img = new Image();
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = rej;
        img.src = url;
      });
      onCapture(drawStamped(img, img.naturalWidth, img.naturalHeight, coords));
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  return createPortal(
    <motion.div className="cam" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="dialog" aria-label={label}>
      <div className="cam__top">
        <span className="cam__rec"><i /> JONLI</span>
        <b>{label}</b>
        <button className="cam__x" onClick={onClose} aria-label="Yopish">✕</button>
      </div>

      <div className="cam__view">
        <video ref={video} playsInline muted autoPlay style={{ transform: facing === 'user' ? 'scaleX(-1)' : undefined }} />
        {state === 'live' && (
          <motion.div className="cam__frame" initial={{ scale: 1.15, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
            <i /><i /><i /><i />
          </motion.div>
        )}
        {state === 'starting' && <div className="cam__msg">Kamera ochilmoqda…</div>}
        {state === 'failed' && (
          <div className="cam__msg">
            <p>Brauzer kamerani ochishga ruxsat bermadi.</p>
            <label className="btn btn--alarm">
              {Icon.camera} Telefon kamerasini ochish
              <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => fromNativeCamera(e.target.files?.[0])} />
            </label>
            <small>Galereyadan tanlab bo'lmaydi — faqat hozir olingan rasm.</small>
          </div>
        )}
        <AnimatePresence>{flash && <motion.div className="cam__flash" initial={{ opacity: 1 }} animate={{ opacity: 0 }} exit={{ opacity: 0 }} />}</AnimatePresence>
        {hint && state === 'live' && <div className="cam__hint">{hint}</div>}
      </div>

      <div className="cam__bar">
        <span className="mono cam__geo">{coords ? `📍 ${coords[0].toFixed(4)}, ${coords[1].toFixed(4)}` : '📍 lokatsiya yo\'q'}</span>
        <motion.button className="cam__shutter" onClick={shoot} disabled={state !== 'live'} whileTap={{ scale: 0.86 }} aria-label="Rasmga olish" />
        <button className="cam__flip" onClick={() => setFacing((f) => (f === 'environment' ? 'user' : 'environment'))} aria-label="Kamerani almashtirish">⟲</button>
      </div>
    </motion.div>,
    document.body,
  );
}
