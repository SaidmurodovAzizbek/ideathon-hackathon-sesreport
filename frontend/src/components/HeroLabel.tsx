import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { useEffect, useState } from 'react';
import { Barcode } from './bits';

const items = [
  { name: 'Qatiq\n1 litr', date: '02.12.2026', expired: true, tone: '#f0c9b8', ch: 'Q', from: 'B', to: 'C', seed: 3 },
  { name: 'Pishloq\nGollandskiy', date: '28.01.2027', expired: false, tone: '#cfe0d1', ch: 'P', from: 'A', to: 'A', seed: 11 },
  { name: 'Bolalar\npyuresi', date: '19.11.2026', expired: true, tone: '#f3e2a1', ch: 'B', from: 'C', to: 'D', seed: 23 },
];

export default function HeroLabel() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((v) => (v + 1) % items.length), 4200);
    return () => clearInterval(t);
  }, []);
  const it = items[i];

  // sichqonchaga qarab 3D egilish
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [8, -8]), { stiffness: 150, damping: 15 });
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-10, 10]), { stiffness: 150, damping: 15 });

  return (
    <motion.div
      className="label-stage"
      style={{ perspective: 900 }}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        mx.set((e.clientX - r.left) / r.width - 0.5);
        my.set((e.clientY - r.top) / r.height - 0.5);
      }}
      onPointerLeave={() => { mx.set(0); my.set(0); }}
      initial={{ opacity: 0, scale: 0.9, rotate: 4 }}
      animate={{ opacity: 1, scale: 1, rotate: 0 }}
      transition={{ duration: 0.9, delay: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <motion.div style={{ rotateX: rx, rotateY: ry, position: 'absolute', inset: 0, transformStyle: 'preserve-3d' }}>
        {/* orqadagi "keyingi" etiketka */}
        <div className="label" style={{ rotate: '5deg', translate: '14px 10px', background: 'var(--paper-2)' }} />
        <AnimatePresence mode="popLayout">
          <motion.div
            key={i}
            className="label"
            initial={{ x: 120, rotate: 8, opacity: 0 }}
            animate={{ x: 0, rotate: -2, opacity: 1 }}
            exit={{ x: -140, rotate: -14, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 120, damping: 18 }}
          >
            <div className="label__top">
              <span>SES/ID-{1040 + i * 37}</span>
              <span>№ {String(i + 1).padStart(3, '0')}</span>
            </div>
            <div className="label__name" style={{ whiteSpace: 'pre-line' }}>{it.name}</div>
            <div className="label__blob" style={{ background: it.tone }}>
              <span>{it.ch}</span>
            </div>
            <div className="label__row">
              <div className="label__date">
                YAROQLILIK MUDDATI
                <b>{it.date}</b>
              </div>
              <Barcode seed={it.seed} bars={22} />
            </div>

            <motion.div
              className={`stamp ${it.expired ? '' : 'stamp--fresh'}`}
              style={{ top: '38%', left: '12%', fontSize: 'clamp(24px, 3vw, 34px)' }}
              initial={{ scale: 3, opacity: 0, rotate: -30 }}
              animate={{ scale: 1, opacity: 1, rotate: -14 }}
              transition={{ delay: 1.1, type: 'spring', stiffness: 400, damping: 14 }}
            >
              {it.expired ? <>Muddati<br />o'tgan</> : <>Yaroqli</>}
              <small>{it.expired ? 'TASDIQLANDI · 3 ta guvoh' : 'TEKSHIRILDI'}</small>
            </motion.div>
          </motion.div>
        </AnimatePresence>
      </motion.div>

      <AnimatePresence mode="wait">
        <motion.div
          key={`tag-${i}`}
          className="float-tag"
          style={{ right: -8, bottom: '9%', background: it.from === it.to ? 'var(--fresh-soft)' : 'var(--mustard)' }}
          initial={{ y: 20, opacity: 0, scale: 0.8 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: -10, opacity: 0 }}
          transition={{ delay: 1.6, type: 'spring', stiffness: 300, damping: 20 }}
        >
          Do'kon ishonchi:
          <span className="mono">{it.from}</span>
          {it.from !== it.to && <>→ <span className="mono" style={{ color: 'var(--alarm)' }}>{it.to}</span></>}
        </motion.div>
      </AnimatePresence>

      <motion.div
        className="float-tag"
        style={{ left: -14, top: '4%', background: 'var(--card)' }}
        animate={{ y: [0, -8, 0] }}
        transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
      >
        📍 230 m · Buxoro, Markaz
      </motion.div>
    </motion.div>
  );
}
