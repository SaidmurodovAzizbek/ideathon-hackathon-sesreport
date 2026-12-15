import { AnimatePresence, motion, useInView } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';

type Msg = { from: 'bot' | 'me'; text?: string; photo?: string; kbd?: string[] };

const script: Msg[] = [
  { from: 'me', text: '/start' },
  { from: 'bot', text: "Salom! Qaysi do'kon haqida xabar berasiz? Lokatsiyangizni yuboring 📍" },
  { from: 'me', text: '📍 Lokatsiya' },
  { from: 'bot', text: "Yaqin do'konlar:", kbd: ['Sarbon Mini · 120m', 'Navro\'z · 340m'] },
  { from: 'me', photo: 'qatiq.jpg' },
  { from: 'me', photo: 'muddat.jpg' },
  { from: 'bot', text: '✅ Qabul qilindi! Shikoyat #1042 tekshiruvga yuborildi. Rahmat!' },
];

export default function TelegramDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: '-100px' });
  const [n, setN] = useState(0);

  useEffect(() => {
    if (!inView) return;
    const t = setTimeout(() => setN((v) => (v >= script.length + 2 ? 0 : v + 1)), n === 0 ? 400 : 1100);
    return () => clearTimeout(t);
  }, [inView, n]);

  return (
    <div className="phone" ref={ref}>
      <div className="phone__screen">
        <div className="phone__head">
          <span className="av">S!</span>
          <div>
            SesReport bot
            <div style={{ fontSize: 12, color: '#7f97ad', fontWeight: 400 }}>bot</div>
          </div>
        </div>
        <AnimatePresence>
          {script.slice(0, Math.min(n, script.length)).map((m, i) => (
            <motion.div
              key={i}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'spring', stiffness: 380, damping: 26 }}
              style={{ display: 'flex', flexDirection: 'column', alignItems: m.from === 'me' ? 'flex-end' : 'flex-start', gap: 6 }}
            >
              <div className={`bubble bubble--${m.from} ${m.photo ? 'bubble--photo' : ''}`}>
                {m.photo ? <div>🖼 {m.photo}</div> : m.text}
              </div>
              {m.kbd && (
                <div className="kbd-row" style={{ width: '82%' }}>
                  {m.kbd.map((k) => <span key={k}>{k}</span>)}
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
