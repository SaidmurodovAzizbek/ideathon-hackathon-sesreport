import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  availableStock,
  db,
  effectivePrice,
  GRACE_MINUTES,
  MAX_NO_SHOWS,
  useDB,
  type PaymentMethod,
  type Promo,
  type Reservation,
} from '../api';
import { money } from '../lib/util';
import { Icon } from './bits';
import { ReservationTicket } from './cards';

const SLOTS = ['12:00', '14:00', '16:00', '17:00', '17:30', '18:00', '19:00', '20:30'];

export default function CartDrawer({
  open,
  initialStoreId,
  quickPromo,
  onClose,
}: {
  open: boolean;
  initialStoreId?: string;
  quickPromo?: Promo | null;
  onClose: () => void;
}) {
  const state = useDB();
  const storeGroups = useMemo(() => {
    const map = new Map<string, { storeId: string; items: { productId: string; qty: number }[] }>();
    for (const c of state.cart) {
      const g = map.get(c.storeId) ?? { storeId: c.storeId, items: [] };
      g.items.push({ productId: c.productId, qty: c.qty });
      map.set(c.storeId, g);
    }
    return Array.from(map.values());
  }, [state.cart]);

  const [activeStoreId, setActiveStoreId] = useState<string | undefined>(initialStoreId);
  const [name, setName] = useState(() => localStorage.getItem('ses-buyer-name') || 'Azizbek T.');
  const [phone, setPhone] = useState(() => localStorage.getItem('ses-buyer-phone') || '+998 90 123 45 67');
  const [slot, setSlot] = useState('17:00');
  const [note, setNote] = useState('');
  const [promoQty, setPromoQty] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    state.noShowCount >= MAX_NO_SHOWS ? 'online' : 'at_pickup',
  );
  const [err, setErr] = useState('');
  const [created, setCreated] = useState<Reservation | null>(null);

  useEffect(() => {
    if (initialStoreId) setActiveStoreId(initialStoreId);
    else if (storeGroups.length && !storeGroups.some((g) => g.storeId === activeStoreId)) {
      setActiveStoreId(storeGroups[0].storeId);
    }
  }, [initialStoreId, storeGroups, activeStoreId]);

  useEffect(() => {
    if (!open) {
      setCreated(null);
      setErr('');
      setPromoQty(1);
    }
  }, [open, quickPromo]);

  const currentStoreId = quickPromo ? quickPromo.storeId : (activeStoreId ?? storeGroups[0]?.storeId);
  const store = state.stores.find((s) => s.id === currentStoreId);
  const group = storeGroups.find((g) => g.storeId === currentStoreId);

  const detailedItems = useMemo(() => {
    if (quickPromo) {
      return [
        {
          id: quickPromo.id,
          name: quickPromo.product,
          qty: promoQty,
          max: quickPromo.qty,
          unit: 'dona',
          unitPrice: quickPromo.newPrice,
          oldPrice: quickPromo.oldPrice,
        },
      ];
    }
    if (!group) return [];
    return group.items
      .map((it) => {
        const p = state.products.find((x) => x.id === it.productId);
        if (!p) return null;
        return {
          id: p.id,
          name: p.name,
          qty: it.qty,
          max: availableStock(p),
          unit: p.unit,
          unitPrice: effectivePrice(p),
          oldPrice: p.price,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [quickPromo, promoQty, group, state.products]);

  const total = detailedItems.reduce((a, x) => a + x.unitPrice * x.qty, 0);
  const saved = detailedItems.reduce((a, x) => a + Math.max(0, x.oldPrice - x.unitPrice) * x.qty, 0);
  const prepayOnly = state.noShowCount >= MAX_NO_SHOWS;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentStoreId) return;
    try {
      localStorage.setItem('ses-buyer-name', name);
      localStorage.setItem('ses-buyer-phone', phone);
    } catch {
      /* ignore */
    }
    try {
      const finalNote =
        note.trim() ||
        (store ? `Soat ${slot} da ${store.name} do'koniga boraman, shu mahsulotlar tayyor tursin.` : '');
      const res = quickPromo
        ? db.reservePromo(quickPromo.id, {
            customerName: name,
            customerPhone: phone,
            pickupSlot: slot,
            note: finalNote,
            paymentMethod: prepayOnly ? 'online' : paymentMethod,
            qty: promoQty,
          })
        : db.createReservation({
            storeId: currentStoreId,
            customerName: name,
            customerPhone: phone,
            pickupSlot: slot,
            note: finalNote,
            paymentMethod: prepayOnly ? 'online' : paymentMethod,
          });
      setCreated(res);
      setErr('');
      setNote('');
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Xatolik yuz berdi');
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="sheet-bg"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            className="drawer"
            role="dialog"
            aria-label="Oldindan bron qilish savati"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 340, damping: 34 }}
          >
            <div className="drawer__head">
              <div>
                <span className="mono muted" style={{ fontSize: 11 }}>CLICK & COLLECT · YETKAZIB BERISHSIZ</span>
                <h3>{created ? 'Bron tasdiqlandi!' : quickPromo ? 'Aksiyani bron qilish' : 'Oldindan bron savati'}</h3>
              </div>
              <button type="button" className="btn btn--sm" onClick={onClose}>✕ Yopish</button>
            </div>

            <div className="drawer__body">
              {created ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div className="card" style={{ padding: 14, background: 'var(--fresh-soft)' }}>
                    <b>Mahsulotlaringiz band qilindi!</b>
                    <div style={{ fontSize: 14, marginTop: 4 }}>
                      Doʻkon xodimi soat <b>{created.pickupSlot}</b> gacha paketni yigʻib <b>“TAYYOR”</b> holatiga oʻtkazadi.
                      Borib navbatsiz <b>#{created.code}</b> PIN-kodni koʻrsatib olib ketasiz.
                    </div>
                  </div>
                  <ReservationTicket res={created} mode="buyer" />
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <Link to="/market?tab=orders" className="btn btn--ink" onClick={onClose}>
                      Mening bronlarimga oʻtish →
                    </Link>
                    <button type="button" className="btn" onClick={() => { setCreated(null); onClose(); }}>
                      Yana xarid qilish
                    </button>
                  </div>
                </div>
              ) : !detailedItems.length ? (
                <div className="empty" style={{ marginTop: 24 }}>
                  <div style={{ fontSize: 32, marginBottom: 8 }}>🛍️</div>
                  <b>Bron savatingiz boʻsh</b>
                  <p style={{ fontSize: 15, margin: '8px 0 18px' }}>
                    Doʻkonlardagi mavjud mahsulotlarni tanlang, borish vaqtingizni belgilang va navbatsiz olib keting.
                  </p>
                  <Link to="/market" className="btn btn--alarm btn--sm" onClick={onClose}>
                    Katalogga oʻtish
                  </Link>
                </div>
              ) : (
                <form className="form" onSubmit={submit}>
                  {!quickPromo && storeGroups.length > 1 && (
                    <div>
                      <span className="mono muted" style={{ fontSize: 11, display: 'block', marginBottom: 6 }}>
                        DOʻKONNI TANLANG ({storeGroups.length} TA DOʻKON SAVATI):
                      </span>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {storeGroups.map((g) => {
                          const st = state.stores.find((s) => s.id === g.storeId);
                          return (
                            <button
                              type="button"
                              key={g.storeId}
                              className="chip"
                              aria-pressed={g.storeId === currentStoreId}
                              onClick={() => setActiveStoreId(g.storeId)}
                            >
                              {st?.name ?? g.storeId} ({g.items.reduce((a, b) => a + b.qty, 0)})
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {store && (
                    <div className="card" style={{ padding: '12px 14px', background: 'var(--mustard-soft)' }}>
                      <div className="mono" style={{ fontSize: 11 }}>OLIB KETISH MANZILI:</div>
                      <div style={{ fontWeight: 700, fontSize: 17 }}>{store.name}</div>
                      <div className="muted" style={{ fontSize: 13 }}>📍 {store.address} · 🕘 Ish vaqti: {store.openHours}</div>
                    </div>
                  )}

                  <div className="card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {detailedItems.map((it) => (
                      <div key={it.id} className="cart-row">
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 700, fontSize: 15 }}>{it.name}</div>
                          <div className="mono muted" style={{ fontSize: 12 }}>
                            {money(it.unitPrice)} / {it.unit}
                            {it.oldPrice > it.unitPrice && (
                              <span style={{ textDecoration: 'line-through', marginLeft: 6 }}>{money(it.oldPrice)}</span>
                            )}
                          </div>
                        </div>
                        <div className="qty-step">
                          <button
                            type="button"
                            onClick={() =>
                              quickPromo ? setPromoQty((q) => Math.max(1, q - 1)) : db.addToCart(it.id, -1)
                            }
                          >
                            −
                          </button>
                          <span className="mono">{it.qty}</span>
                          <button
                            type="button"
                            disabled={it.qty >= it.max}
                            onClick={() =>
                              quickPromo ? setPromoQty((q) => Math.min(it.max, q + 1)) : db.addToCart(it.id, 1)
                            }
                          >
                            +
                          </button>
                        </div>
                        <b className="mono" style={{ fontSize: 14, minWidth: 86, textAlign: 'right' }}>
                          {money(it.unitPrice * it.qty)}
                        </b>
                      </div>
                    ))}
                  </div>

                  <div>
                    <span className="mono muted" style={{ fontSize: 12, textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>
                      Qachon olib ketasiz? (Time-Slot) *
                    </span>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                      {SLOTS.map((sl) => (
                        <button
                          key={sl}
                          type="button"
                          className="chip"
                          aria-pressed={slot === sl}
                          onClick={() => setSlot(sl)}
                        >
                          {Icon.clock} {sl}
                        </button>
                      ))}
                      <input
                        type="time"
                        value={slot}
                        onChange={(e) => setSlot(e.target.value)}
                        style={{ width: 120, padding: '6px 10px', borderRadius: 999 }}
                        aria-label="Aniq vaqt"
                      />
                    </div>
                    <div className="mono muted" style={{ fontSize: 11 }}>
                      ⏳ Bron belgilangan vaqtdan keyin <b>+{GRACE_MINUTES} daqiqa</b> saqlanadi, kelinmasa avtomatik bekor boʻladi.
                    </div>
                  </div>

                  <div className="form__row">
                    <label>
                      <span>Ismingiz *</span>
                      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ismingiz" />
                    </label>
                    <label>
                      <span>Telefon raqam *</span>
                      <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+998 90 123 45 67" />
                    </label>
                  </div>

                  <label>
                    <span>Doʻkon egasiga izoh</span>
                    <textarea
                      rows={2}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder={`Soat ${slot} da ${store?.name ?? "do'kon"}ga boraman, shu mahsulotlar tayyor tursin`}
                    />
                  </label>

                  <div>
                    <span className="mono muted" style={{ fontSize: 12, textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>
                      Toʻlov usuli
                    </span>
                    {prepayOnly && (
                      <div className="wz-err" style={{ marginTop: 0, marginBottom: 8, fontSize: 13 }}>
                        Sizda {state.noShowCount} marta olib ketilmagan bron mavjud — faqat oldindan onlayn toʻlov ruxsat etiladi.
                      </div>
                    )}
                    <div className="form__row">
                      <button
                        type="button"
                        className="pay-opt"
                        disabled={prepayOnly}
                        aria-pressed={!prepayOnly && paymentMethod === 'at_pickup'}
                        onClick={() => setPaymentMethod('at_pickup')}
                      >
                        <b>🏪 Doʻkonda toʻlash</b>
                        <small>Olib ketishda naqd yoki terminal</small>
                      </button>
                      <button
                        type="button"
                        className="pay-opt"
                        aria-pressed={prepayOnly || paymentMethod === 'online'}
                        onClick={() => setPaymentMethod('online')}
                      >
                        <b>💳 Ilovada toʻlash</b>
                        <small>Oldindan toʻlov — 10 soniyada olib ketish</small>
                      </button>
                    </div>
                  </div>

                  <div className="receipt">
                    <div className="receipt__row">
                      <span>Mahsulotlar ({detailedItems.reduce((a, x) => a + x.qty, 0)} ta)</span>
                      <i />
                      <b className="mono">{money(total + saved)}</b>
                    </div>
                    {saved > 0 && (
                      <div className="receipt__row" style={{ color: 'var(--fresh)' }}>
                        <span>Chegirma tejami</span>
                        <i />
                        <b className="mono">−{money(saved)}</b>
                      </div>
                    )}
                    <div className="receipt__row">
                      <span>Yetkazib berish</span>
                      <i />
                      <b className="mono">0 soʻm (Oʻzi olib ketish)</b>
                    </div>
                    <div className="receipt__row" style={{ fontSize: 18, marginTop: 6 }}>
                      <span><b>JAMI</b></span>
                      <i />
                      <b className="display">{money(total)}</b>
                    </div>
                  </div>

                  {err && <div className="wz-err" style={{ marginTop: 0 }}>{err}</div>}

                  <button type="submit" className="btn btn--alarm" style={{ justifyContent: 'center', width: '100%' }}>
                    {Icon.bag} Soat {slot} ga bron qilish · {money(total)}
                  </button>
                </form>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
