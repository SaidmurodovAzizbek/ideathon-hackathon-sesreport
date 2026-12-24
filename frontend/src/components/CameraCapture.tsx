import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './bits';

export interface Shot {
  dataUrl: string;
  takenAt: string; // ISO
  kind?: 'photo' | 'video';
  durationSec?: number;
  mimeType?: string;
}

type Props = {
  label: string;
  hint?: string;
  mode?: 'photo' | 'video';
  maxDurationSec?: number;
  coords?: [number, number] | null;
  onCapture: (s: Shot) => void;
  onClose: () => void;
};

const pad = (n: number) => String(n).padStart(2, '0');
const fmtTimer = (sec: number) => `${pad(Math.floor(sec / 60))}:${pad(sec % 60)}`;
const stampText = (d: Date, c?: [number, number] | null) =>
  `SesReport · ${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` +
  (c ? ` · ${c[0].toFixed(5)}, ${c[1].toFixed(5)}` : '');

/** Max allowed age for a native-camera fallback capture (rejects older gallery picks) */
const MAX_FALLBACK_AGE_MS = 3 * 60_000;

function pickVideoMime(): string {
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4',
  ];
  if (typeof MediaRecorder === 'undefined') return '';
  return candidates.find((m) => MediaRecorder.isTypeSupported?.(m)) || '';
}

function drawWatermark(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  now: Date,
  coords?: [number, number] | null,
) {
  const fs = Math.max(13, Math.round(w / 38));
  ctx.fillStyle = 'rgba(22,19,15,.72)';
  ctx.fillRect(0, h - fs * 2, w, fs * 2);
  ctx.fillStyle = '#f2b31b';
  ctx.font = `700 ${fs}px ui-monospace, Menlo, monospace`;
  ctx.textBaseline = 'middle';
  ctx.fillText(stampText(now, coords), fs * 0.6, h - fs);
}

/** Stamp time and location on the frame as proof of a live shot */
function drawStamped(src: CanvasImageSource, w: number, h: number, coords?: [number, number] | null): Shot {
  const max = 1280;
  const k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  const x = c.getContext('2d')!;
  x.drawImage(src, 0, 0, c.width, c.height);
  const now = new Date();
  drawWatermark(x, c.width, c.height, now, coords);
  return { dataUrl: c.toDataURL('image/jpeg', 0.8), takenAt: now.toISOString(), kind: 'photo' };
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const reader = new FileReader();
    reader.onload = () => res(String(reader.result));
    reader.onerror = () => rej(new Error("Videoni o'qib bo'lmadi"));
    reader.readAsDataURL(blob);
  });
}

/**
 * Live camera ONLY (both photo and video).
 * Uses getUserMedia (+ MediaRecorder for video) with live timestamp & GPS watermark.
 * Never opens the gallery; native fallback strictly enforces `capture="environment"` + file freshness check.
 */
export default function CameraCapture({
  label,
  hint,
  mode = 'photo',
  maxDurationSec = 15,
  coords,
  onCapture,
  onClose,
}: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const drawTimer = useRef<number | null>(null);
  const countTimer = useRef<number | null>(null);
  const recCanvasStream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const startedRecAt = useRef<number>(0);

  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [state, setState] = useState<'starting' | 'live' | 'failed'>('starting');
  const [flash, setFlash] = useState(false);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [err, setErr] = useState('');

  const cleanupRecording = () => {
    if (drawTimer.current) {
      window.clearInterval(drawTimer.current);
      drawTimer.current = null;
    }
    if (countTimer.current) {
      window.clearInterval(countTimer.current);
      countTimer.current = null;
    }
    recCanvasStream.current?.getTracks().forEach((t) => t.stop());
    recCanvasStream.current = null;
    setRecording(false);
  };

  useEffect(() => {
    let cancelled = false;
    const stop = () => {
      try {
        if (recorder.current && recorder.current.state !== 'inactive') recorder.current.stop();
      } catch {
        /* ignore */
      }
      cleanupRecording();
      stream.current?.getTracks().forEach((t) => t.stop());
    };
    setState('starting');
    setErr('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setState('failed');
      return;
    }
    const videoConstraints: MediaTrackConstraints =
      mode === 'video'
        ? { facingMode: { ideal: facing }, width: { ideal: 640 }, height: { ideal: 480 } }
        : { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1440 } };

    const openMedia = async () => {
      try {
        return await navigator.mediaDevices.getUserMedia({ video: videoConstraints, audio: mode === 'video' });
      } catch {
        // Fallback to video-only if microphone permission was denied
        if (mode === 'video') {
          return await navigator.mediaDevices.getUserMedia({ video: videoConstraints, audio: false });
        }
        throw new Error('no-camera');
      }
    };

    openMedia()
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
  }, [facing, mode]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  const shootPhoto = () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    setFlash(true);
    setTimeout(() => setFlash(false), 180);
    navigator.vibrate?.(30);
    onCapture(drawStamped(v, v.videoWidth, v.videoHeight, coords));
  };

  const stopVideo = () => {
    try {
      if (recorder.current && recorder.current.state !== 'inactive') {
        recorder.current.stop();
      }
    } catch {
      cleanupRecording();
    }
  };

  const startVideo = () => {
    const v = video.current;
    const rawStream = stream.current;
    if (!v || !rawStream || !v.videoWidth) return;
    if (typeof MediaRecorder === 'undefined') {
      setState('failed');
      return;
    }

    setErr('');
    chunks.current = [];
    startedRecAt.current = Date.now();
    setElapsed(0);

    // Stamp live timestamp & GPS directly onto recorded frames via canvas
    let recordStream: MediaStream = rawStream;
    const canvas = document.createElement('canvas');
    const maxW = 640;
    const k = Math.min(1, maxW / Math.max(v.videoWidth, v.videoHeight));
    canvas.width = Math.round(v.videoWidth * k);
    canvas.height = Math.round(v.videoHeight * k);
    const ctx = canvas.getContext('2d');

    if (ctx && typeof canvas.captureStream === 'function') {
      const paint = () => {
        if (facing === 'user') {
          ctx.save();
          ctx.scale(-1, 1);
          ctx.drawImage(v, -canvas.width, 0, canvas.width, canvas.height);
          ctx.restore();
        } else {
          ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
        }
        drawWatermark(ctx, canvas.width, canvas.height, new Date(), coords);
      };
      paint();
      drawTimer.current = window.setInterval(paint, 1000 / 20);
      const stamped = canvas.captureStream(20);
      rawStream.getAudioTracks().forEach((t) => stamped.addTrack(t.clone()));
      recCanvasStream.current = stamped;
      recordStream = stamped;
    }

    const mimeType = pickVideoMime();
    let mr: MediaRecorder;
    try {
      mr = new MediaRecorder(recordStream, {
        ...(mimeType ? { mimeType } : {}),
        videoBitsPerSecond: 380_000,
      });
    } catch {
      mr = new MediaRecorder(recordStream);
    }

    mr.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.current.push(ev.data);
    };

    mr.onstop = async () => {
      const dur = Math.max(1, Math.round((Date.now() - startedRecAt.current) / 1000));
      cleanupRecording();
      const finalMime = mr.mimeType || mimeType || 'video/webm';
      const blob = new Blob(chunks.current, { type: finalMime });
      if (blob.size < 1024) {
        setErr('Video yozilmadi — qaytadan urinib ko\'ring.');
        return;
      }
      if (blob.size > 12 * 1024 * 1024) {
        setErr('Video hajmi juda katta — qisqaroq yozib oling.');
        return;
      }
      const dataUrl = await blobToDataUrl(blob);
      navigator.vibrate?.(40);
      onCapture({
        dataUrl,
        takenAt: new Date(startedRecAt.current).toISOString(),
        kind: 'video',
        durationSec: dur,
        mimeType: finalMime,
      });
    };

    recorder.current = mr;
    mr.start(250);
    setRecording(true);
    navigator.vibrate?.(25);

    countTimer.current = window.setInterval(() => {
      const s = Math.floor((Date.now() - startedRecAt.current) / 1000);
      setElapsed(s);
      if (s >= maxDurationSec) {
        stopVideo();
      }
    }, 250);
  };

  const fromNativeCamera = async (f?: File) => {
    if (!f) return;
    setErr('');
    // Reject files that don't match expected type
    if (mode === 'photo' && !f.type.startsWith('image/')) {
      setErr('Faqat jonli rasm qabul qilinadi.');
      return;
    }
    if (mode === 'video' && !f.type.startsWith('video/')) {
      setErr('Faqat jonli video qabul qilinadi.');
      return;
    }
    // Reject stale files picked from gallery on browsers that ignore `capture`
    if (f.lastModified && Date.now() - f.lastModified > MAX_FALLBACK_AGE_MS) {
      setErr("Galereyadan tanlab bo'lmaydi — iltimos, hozir kameradan jonli oling!");
      return;
    }

    if (mode === 'video') {
      if (f.size > 12 * 1024 * 1024) {
        setErr('Video hajmi 12 MB dan oshmasin — qisqaroq video oling.');
        return;
      }
      const dataUrl = await blobToDataUrl(f);
      onCapture({
        dataUrl,
        takenAt: new Date().toISOString(),
        kind: 'video',
        mimeType: f.type || 'video/mp4',
      });
      return;
    }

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
        <span className="cam__rec">
          <i /> {recording ? `REC ${fmtTimer(elapsed)} / ${fmtTimer(maxDurationSec)}` : mode === 'video' ? 'JONLI VIDEO' : 'JONLI'}
        </span>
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
              {Icon.camera} {mode === 'video' ? 'Telefon videokamerasini ochish' : 'Telefon kamerasini ochish'}
              <input
                type="file"
                accept={mode === 'video' ? 'video/*' : 'image/*'}
                capture="environment"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  void fromNativeCamera(file);
                }}
              />
            </label>
            <small>
              {mode === 'video'
                ? "Galereyadan tanlab bo'lmaydi — faqat hozir olingan jonli video."
                : "Galereyadan tanlab bo'lmaydi — faqat hozir olingan jonli rasm."}
            </small>
            {err && <div className="wz-err" style={{ color: 'var(--ink)' }}>{err}</div>}
          </div>
        )}
        <AnimatePresence>{flash && <motion.div className="cam__flash" initial={{ opacity: 1 }} animate={{ opacity: 0 }} exit={{ opacity: 0 }} />}</AnimatePresence>
        {hint && state === 'live' && !recording && <div className="cam__hint">{hint}</div>}
        {recording && (
          <div className="cam__hint" style={{ background: 'rgba(255,77,31,.88)' }}>
            ● Yozilmoqda… To'xtatish uchun tugmani bosing
          </div>
        )}
        {err && state === 'live' && (
          <div className="cam__hint" style={{ top: 'auto', bottom: 16, background: 'rgba(255,77,31,.92)' }}>
            {err}
          </div>
        )}
      </div>

      <div className="cam__bar">
        <span className="mono cam__geo">
          {coords ? `📍 ${coords[0].toFixed(4)}, ${coords[1].toFixed(4)}` : "📍 lokatsiya yo'q"}
        </span>
        {mode === 'video' ? (
          <motion.button
            className={`cam__shutter ${recording ? 'cam__shutter--rec' : ''}`}
            onClick={recording ? stopVideo : startVideo}
            disabled={state !== 'live'}
            whileTap={{ scale: 0.88 }}
            aria-label={recording ? "Videoni to'xtatish" : 'Video yozishni boshlash'}
          />
        ) : (
          <motion.button
            className="cam__shutter"
            onClick={shootPhoto}
            disabled={state !== 'live'}
            whileTap={{ scale: 0.86 }}
            aria-label="Rasmga olish"
          />
        )}
        <button
          className="cam__flip"
          disabled={recording}
          onClick={() => setFacing((f) => (f === 'environment' ? 'user' : 'environment'))}
          aria-label="Kamerani almashtirish"
        >
          ⟲
        </button>
      </div>
    </motion.div>,
    document.body,
  );
}
