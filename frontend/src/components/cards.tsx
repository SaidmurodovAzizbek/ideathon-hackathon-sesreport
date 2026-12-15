import { motion, useInView } from 'framer-motion';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useStore, type Promo, type Report } from '../api';
import { daysBetween, fmtDate, gradeColor, gradeOf, money, statusLabel, timeAgo } from '../lib/util';
import { Grade } from './bits';

const cardAnim = {
  hidden: { opacity: 0, y: 30, rotate: -1.5 },
  show: (i: number) => ({ opacity: 1, y: 0, rotate: 0, transition: { delay: (i % 6) * 0.06, duration: 0.55, ease: [0.2, 0.8, 0.2, 1] as const } }),
};

export function ReportCard({ r, i = 0, children }: { r: Report; i?: number; children?: ReactNode }) {
  const store = useStore(r.storeId);
  const overdue = daysBetween(r.expiredOn, r.reportedAt);
  return (
    <motion.article
      className="card rcard"
      variants={cardAnim}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '-40px' }}
      custom={i}
      layout
      whileHover={{ y: -4 }}
    >
      <div className="rcard__photo" style={{ background: `repeating-linear-gradient(-45deg, ${r.photoTone} 0 14px, color-mix(in srgb, ${r.photoTone} 85%, #000) 14px 28px)` }}>
        <span className="rcard__src">{r.source === 'telegram' ? '✈ Telegram' : '◎ Web'}</span>
        <span className={`status status--${r.status} rcard__status`}>{statusLabel[r.status]}</span>
        {r.photos?.length ? (
          <div className="rcard__photos">
            {r.photos.map((src, k) => <img key={k} src={src} alt={k ? 'Muddat yozilgan joy' : r.product} />)}
          </div>
        ) : (
          <div className="pkg">
            <div className="pkg__name">{r.product}</div>
            <div>
              <div className="mono" style={{ fontSize: 10, color: 'var(--ink-2)' }}>YAROQLI:</div>
              <div className="pkg__date">{fmtDate(r.expiredOn)}</div>
            </div>
          </div>
        )}
      </div>
      <div className="rcard__body">
        <div className="overdue">Muddati {overdue} kun oldin tugagan</div>
        {store && (
          <Link to={`/store/${store.id}`} className="rcard__store">
            <Grade score={store.trust} size="sm" />
            <span>
              {store.name}
              <div className="muted" style={{ fontSize: 13, fontWeight: 400 }}>{store.district}</div>
            </span>
          </Link>
        )}
        {r.note && <p style={{ margin: 0, fontSize: 15 }}>“{r.note}”</p>}
        {r.rejectReason && r.status === 'rejected' && <p className="mono muted" style={{ margin: 0, fontSize: 12 }}>Rad sababi: {r.rejectReason}</p>}
        {r.reply && (
          <div className="reply">
            <b>Do'kon javobi</b>
            {r.reply.text}
          </div>
        )}
        {children}
        <div className="rcard__meta">
          <span>{r.author}</span>
          <span>{timeAgo(r.reportedAt)}</span>
        </div>
      </div>
    </motion.article>
  );
}

function useCountdown(iso: string) {
  const [left, setLeft] = useState(() => new Date(iso).getTime() - Date.now());
  useEffect(() => {
    const t = setInterval(() => setLeft(new Date(iso).getTime() - Date.now()), 1000);
    return () => clearInterval(t);
  }, [iso]);
  const s = Math.max(0, Math.floor(left / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h >= 48) return `${Math.floor(h / 24)} kun`;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function PromoCard({ p, i = 0, onRemove }: { p: Promo; i?: number; onRemove?: () => void }) {
  const store = useStore(p.storeId);
  const off = Math.round((1 - p.newPrice / p.oldPrice) * 100);
  const cd = useCountdown(p.endsAt);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });
  return (
    <motion.div
      ref={ref}
      className="ptag"
      initial={{ opacity: 0, rotate: -14, y: -40 }}
      animate={inView ? { opacity: 1, rotate: [-14, 6, -3, 1.5, 0], y: 0 } : undefined}
      transition={{ delay: (i % 6) * 0.08, duration: 1.1, ease: 'easeOut' }}
      whileHover={{ rotate: [0, -2.5, 2, -1, 0], transition: { duration: 0.6 } }}
    >
      <span className="ptag__off">−{off}%</span>
      {onRemove && <button className="ptag__x" onClick={onRemove} aria-label="Aksiyani o'chirish">✕</button>}
      <span className="ptag__tag">{p.tag}</span>
      <div className="ptag__name">{p.product}</div>
      <div className="ptag__prices">
        <span className="ptag__new">{money(p.newPrice)}</span>
        <span className="ptag__old">
          {money(p.oldPrice)}
          <motion.i initial={{ scaleX: 0 }} animate={inView ? { scaleX: 1 } : undefined} transition={{ delay: 0.6 + (i % 6) * 0.08, duration: 0.4 }} />
        </span>
      </div>
      <div className="mono" style={{ fontSize: 12 }}>Yaroqli: {fmtDate(p.bestBefore)} · {p.qty} dona qoldi</div>
      <div className="ptag__foot">
        {store ? (
          <Link to={`/store/${store.id}`} style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ width: 10, height: 10, borderRadius: 99, background: gradeColor[gradeOf(store.trust)], border: '1.5px solid var(--ink)' }} />
            {store.name}
          </Link>
        ) : <span />}
        <span className="countdown" title="Aksiya tugashiga">⏱ {cd}</span>
      </div>
    </motion.div>
  );
}

/** Yarim aylana ishonch o'lchagichi */
export function TrustGauge({ score }: { score: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true });
  const g = gradeOf(score);
  const [n, setN] = useState(0);
  const prev = useRef(0);
  useEffect(() => {
    if (!inView) return;
    let raf = 0;
    const t0 = performance.now();
    const from = prev.current;
    prev.current = score;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / 1400);
      setN(Math.round(from + (score - from) * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, score]);

  return (
    <div className="gauge" ref={ref}>
      <svg viewBox="0 0 260 150" width="260" height="150">
        {Array.from({ length: 21 }, (_, i) => {
          const a = Math.PI - (i / 20) * Math.PI;
          const r1 = 118, r2 = i % 5 === 0 ? 102 : 110;
          return <line key={i} x1={130 + r1 * Math.cos(a)} y1={135 - r1 * Math.sin(a)} x2={130 + r2 * Math.cos(a)} y2={135 - r2 * Math.sin(a)} stroke="var(--ink)" strokeWidth={i % 5 === 0 ? 3 : 1.5} />;
        })}
        <path d="M 30 135 A 100 100 0 0 1 230 135" fill="none" stroke="var(--paper-2)" strokeWidth="18" strokeLinecap="round" />
        <motion.path
          d="M 30 135 A 100 100 0 0 1 230 135"
          fill="none"
          stroke={gradeColor[g]}
          strokeWidth="18"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={inView ? { pathLength: score / 100 } : undefined}
          transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
        />
        <path d="M 30 135 A 100 100 0 0 1 230 135" fill="none" stroke="var(--ink)" strokeWidth="2" strokeDasharray="2 6" />
      </svg>
      <div className="gauge__n">{n}</div>
      <div className="gauge__l">ishonch balli / 100</div>
    </div>
  );
}
