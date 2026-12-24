import { motion, useInView } from 'framer-motion';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  availableStock,
  db,
  discountPercent,
  effectivePrice,
  hasActiveSubscription,
  isSaleActive,
  useDB,
  useStore,
  type Product,
  type Promo,
  type Report,
  type Reservation,
} from '../api';
import { daysBetween, fmtDate, gradeColor, gradeOf, money, statusLabel, timeAgo } from '../lib/util';
import { Barcode, Grade, Icon } from './bits';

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
        {r.video && (
          <video className="rcard__video" src={r.video} controls playsInline preload="metadata" />
        )}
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

function useCountdown(iso?: string) {
  const [left, setLeft] = useState(() => (iso ? new Date(iso).getTime() - Date.now() : 0));
  useEffect(() => {
    if (!iso) return;
    const t = setInterval(() => setLeft(new Date(iso).getTime() - Date.now()), 1000);
    return () => clearInterval(t);
  }, [iso]);
  if (!iso) return '';
  const s = Math.max(0, Math.floor(left / 1000));
  if (s === 0) return 'Tugadi';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h >= 48) return `${Math.floor(h / 24)} kun`;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function PromoCard({
  p,
  i = 0,
  onRemove,
  onReserve,
}: {
  p: Promo;
  i?: number;
  onRemove?: () => void;
  onReserve?: (promo: Promo) => void;
}) {
  const store = useStore(p.storeId);
  const off = Math.round((1 - p.newPrice / p.oldPrice) * 100);
  const cd = useCountdown(p.endsAt);
  const ended = cd === 'Tugadi' || p.qty <= 0 || Boolean(p.pausedBySub);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });
  return (
    <motion.div
      ref={ref}
      className={`ptag ${p.marketPlus ? 'ptag--mp' : ''}`}
      style={p.pausedBySub ? { opacity: 0.65, background: 'var(--paper-2)' } : undefined}
      initial={{ opacity: 0, rotate: -14, y: -40 }}
      animate={inView ? { opacity: 1, rotate: [-14, 6, -3, 1.5, 0], y: 0 } : undefined}
      transition={{ delay: (i % 6) * 0.08, duration: 1.1, ease: 'easeOut' }}
      whileHover={{ rotate: [0, -2.5, 2, -1, 0], transition: { duration: 0.6 } }}
    >
      <span className="ptag__off">−{off}%</span>
      {onRemove && <button className="ptag__x" onClick={onRemove} aria-label="Aksiyani o'chirish">✕</button>}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        <span className="ptag__tag">{p.tag}</span>
        {p.marketPlus && <span className="mp-badge">{Icon.bolt} MarketPlus</span>}
        {p.pausedBySub && <span className="ptag__tag" style={{ background: 'var(--alarm-soft)' }}>Obuna tugagan</span>}
      </div>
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
      {onReserve && !onRemove && (
        <button
          type="button"
          className="btn btn--ink btn--sm"
          disabled={ended}
          style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}
          onClick={() => onReserve(p)}
        >
          {Icon.bag} {ended ? 'Aksiya yakunlangan' : "Bron qilish · O'zi olib ketish"}
        </button>
      )}
    </motion.div>
  );
}

export function ProductCard({
  product,
  i = 0,
  onOpenCart,
  sellerActions,
}: {
  product: Product;
  i?: number;
  onOpenCart?: (storeId: string) => void;
  sellerActions?: ReactNode;
}) {
  const state = useDB();
  const store = state.stores.find((s) => s.id === product.storeId);
  const subscribed = hasActiveSubscription(state, product.storeId);
  const saleOn = isSaleActive(product);
  const currPrice = effectivePrice(product);
  const off = saleOn ? discountPercent(product.price, product.salePrice) : 0;
  const avail = availableStock(product);
  const cartQty = state.cart.find((c) => c.productId === product.id)?.qty ?? 0;
  const cd = useCountdown(saleOn ? product.saleEndsAt : undefined);

  return (
    <motion.article
      className={`card pcard ${product.marketPlus ? 'pcard--mp' : ''}`}
      variants={cardAnim}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '-40px' }}
      custom={i}
      layout
      whileHover={{ y: -4 }}
      style={product.status === 'paused_limit' ? { opacity: 0.65 } : undefined}
    >
      <div
        className="pcard__photo"
        style={{
          background: `repeating-linear-gradient(-45deg, ${product.tone} 0 14px, color-mix(in srgb, ${product.tone} 86%, #000) 14px 28px)`,
        }}
      >
        <div className="pcard__badges">
          <span className="rcard__src" style={{ position: 'static' }}>{product.category}</span>
          {product.marketPlus && <span className="mp-badge">{Icon.bolt} MarketPlus</span>}
        </div>
        {off > 0 && <span className="ptag__off" style={{ top: 10, right: 10 }}>−{off}%</span>}
        {product.image ? (
          <img src={product.image} alt={product.name} className="pcard__img" />
        ) : product.video ? (
          <video src={product.video} className="pcard__img" controls playsInline preload="metadata" />
        ) : (
          <div className="pcard__pkg">
            <div className="mono muted" style={{ fontSize: 10 }}>NAVBAТSIZ OLIB KETISH</div>
            <div className="pkg__name">{product.name}</div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'end', gap: 6 }}>
              <span className="mono" style={{ fontSize: 11 }}>{product.unit.toUpperCase()}</span>
              <Barcode seed={product.id.charCodeAt(product.id.length - 1) * 13} bars={14} />
            </div>
          </div>
        )}
      </div>

      <div className="pcard__body">
        <div className="pcard__title">{product.name}</div>

        {store && (
          <Link to={`/store/${store.id}`} className="pcard__store">
            <Grade score={store.trust} size="sm" />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span>{store.name}</span>
                {subscribed && <span className="pro-pill">PRO</span>}
              </div>
              <div className="muted" style={{ fontSize: 12 }}>{store.district} · {store.openHours}</div>
            </div>
          </Link>
        )}

        <div className="pcard__prices">
          <span className="pcard__now">{money(currPrice)}</span>
          <span className="mono muted" style={{ fontSize: 12 }}>/ {product.unit}</span>
          {saleOn && (
            <span className="ptag__old" style={{ marginLeft: 'auto' }}>
              {money(product.price)}
              <i style={{ transform: 'scaleX(1)' }} />
            </span>
          )}
        </div>

        <div className="pcard__stock">
          <span className="mono" style={{ fontSize: 12, color: avail > 0 ? 'var(--fresh)' : 'var(--alarm)', fontWeight: 700 }}>
            {avail > 0 ? `● Mavjud: ${avail} ${product.unit}` : '✕ Vaqtincha tugadi'}
          </span>
          {product.reservedQty > 0 && (
            <span className="mono muted" style={{ fontSize: 11 }}>({product.reservedQty} band)</span>
          )}
          {saleOn && cd && <span className="countdown" style={{ marginLeft: 'auto', fontSize: 11 }}>⏱ {cd}</span>}
        </div>

        {product.status === 'paused_limit' && (
          <div className="mono" style={{ fontSize: 11, padding: '6px 8px', background: 'var(--mustard-soft)', borderRadius: 8, border: '1.5px solid var(--ink)' }}>
            Obuna muddati tugagani sababli pauzada (bepul limitdan tashqari)
          </div>
        )}

        {sellerActions ? (
          sellerActions
        ) : (
          <div className="pcard__cta">
            {cartQty === 0 ? (
              <button
                type="button"
                className={`btn btn--sm ${off >= 50 ? 'btn--alarm' : 'btn--ink'}`}
                disabled={avail <= 0 || product.status !== 'active'}
                style={{ width: '100%', justifyContent: 'center' }}
                onClick={() => db.addToCart(product.id, 1)}
              >
                {Icon.bag} {avail > 0 ? 'Bron savatiga +' : 'Qolmagan'}
              </button>
            ) : (
              <div className="qty-bar">
                <div className="qty-step">
                  <button type="button" aria-label="Kamaytirish" onClick={() => db.addToCart(product.id, -1)}>−</button>
                  <span className="mono">{cartQty}</span>
                  <button
                    type="button"
                    aria-label="Ko'paytirish"
                    disabled={cartQty >= avail}
                    onClick={() => db.addToCart(product.id, 1)}
                  >
                    +
                  </button>
                </div>
                {onOpenCart && (
                  <button type="button" className="btn btn--alarm btn--sm" onClick={() => onOpenCart(product.storeId)}>
                    Bron qilish →
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </motion.article>
  );
}

const resStatusMeta: Record<Reservation['status'], { label: string; bg: string; color?: string }> = {
  pending: { label: 'Yigʻilmoqda', bg: 'var(--mustard)' },
  ready: { label: 'TAYYOR · Navbatsiz oling!', bg: 'var(--fresh)', color: 'var(--paper)' },
  completed: { label: 'Olib ketildi ✓', bg: 'var(--paper-2)' },
  cancelled: { label: 'Bekor qilindi', bg: 'var(--paper-2)', color: 'var(--ink-2)' },
  expired: { label: 'Muddati oʻtdi (Kelindi yoʻq)', bg: 'var(--alarm-soft)', color: 'var(--alarm)' },
};

export function ReservationTicket({
  res,
  mode = 'buyer',
  children,
}: {
  res: Reservation;
  mode?: 'buyer' | 'seller';
  children?: ReactNode;
}) {
  const store = useStore(res.storeId);
  const meta = resStatusMeta[res.status];
  const expCd = useCountdown(res.status === 'pending' || res.status === 'ready' ? res.expiresAt : undefined);

  return (
    <motion.div className="card ticket" layout initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
      {res.status === 'ready' && (
        <motion.div
          className="stamp stamp--fresh ticket__stamp"
          initial={{ scale: 2.2, opacity: 0, rotate: -24 }}
          animate={{ scale: 1, opacity: 0.9, rotate: -10 }}
          transition={{ type: 'spring', stiffness: 360, damping: 16 }}
        >
          TAYYOR!
          <small>NAVBATSIZ</small>
        </motion.div>
      )}
      {res.status === 'completed' && (
        <div className="stamp stamp--gray ticket__stamp" style={{ rotate: '-8deg', opacity: 0.7 }}>
          TOPShIRILDI
          <small>TOʻLANDI</small>
        </div>
      )}

      <div className="ticket__top">
        <div>
          <span
            className="status"
            style={{ background: meta.bg, color: meta.color ?? 'var(--ink)', rotate: '-1deg' }}
          >
            {meta.label}
          </span>
          <h3 style={{ marginTop: 10 }}>
            {mode === 'buyer' ? (store?.name ?? "Do'kon") : res.customerName}
          </h3>
          <div className="mono muted" style={{ fontSize: 12, marginTop: 4 }}>
            {mode === 'buyer'
              ? `📍 ${store?.address ?? ''} · 🕘 ${store?.openHours ?? ''}`
              : `📞 ${res.customerPhone} · Bron #${res.id.slice(-5).toUpperCase()}`}
          </div>
        </div>

        <div className="ticket__pin">
          <span className="mono" style={{ fontSize: 10 }}>OLISH PIN-KODI</span>
          <b>#{res.code}</b>
          <Barcode seed={Number(res.code) || 42} bars={18} />
        </div>
      </div>

      <div className="ticket__slot">
        <span>{Icon.clock} Olib ketish vaqti: <b>Soat {res.pickupSlot}</b></span>
        {(res.status === 'pending' || res.status === 'ready') && expCd && (
          <span className="mono" style={{ fontSize: 12 }}>
            Bron saqlanadi: <b>{expCd}</b> {res.extended && '(+30 daq uzaytirilgan)'}
          </span>
        )}
      </div>

      {res.note && (
        <div className="ticket__note">
          <span className="mono muted" style={{ fontSize: 11 }}>IZOH: </span>“{res.note}”
        </div>
      )}

      <div className="receipt" style={{ marginTop: 12 }}>
        {res.items.map((it) => (
          <div key={it.productId} className="receipt__row">
            <span>{it.name} × {it.qty} {it.unit}</span>
            <i />
            <b className="mono">{money(it.unitPrice * it.qty)}</b>
          </div>
        ))}
        {res.savedAmount > 0 && (
          <div className="receipt__row" style={{ color: 'var(--fresh)' }}>
            <span>Aksiya boʻyicha tejaldi</span>
            <i />
            <b className="mono">−{money(res.savedAmount)}</b>
          </div>
        )}
        <div className="receipt__row" style={{ borderTop: '1.5px dashed var(--ink)', marginTop: 6, paddingTop: 8, fontSize: 17 }}>
          <span><b>JAMI TOʻLOV</b></span>
          <i />
          <b className="display">{money(res.totalAmount)}</b>
        </div>
        <div className="receipt__foot" style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
          <span>
            {res.paymentMethod === 'online' ? '💳 Ilovada onlayn toʻlov' : '🏪 Doʻkonda olib ketishda toʻlov'}
          </span>
          <b style={{ color: res.paymentStatus === 'paid' ? 'var(--fresh)' : 'var(--ink)' }}>
            {res.paymentStatus === 'paid' ? 'TOʻLANGAN ✓' : res.paymentStatus === 'refunded' ? 'QAYTARILDI ↩' : 'TOʻLANMAGAN'}
          </b>
        </div>
      </div>

      {children && <div className="ticket__actions">{children}</div>}
    </motion.div>
  );
}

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
