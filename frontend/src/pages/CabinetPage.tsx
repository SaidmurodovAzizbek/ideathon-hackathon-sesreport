import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  availableStock,
  db,
  discountPercent,
  FREE_PRODUCT_LIMIT,
  getStoreSubscription,
  hasActiveSubscription,
  MARKET_PLUS_PRICE,
  PAY_PER_POST_PRICE,
  sortByDate,
  SUBSCRIPTION_PRICE,
  useDB,
  type Product,
  type ProductUnit,
  type Promo,
  type Report,
  type Reservation,
} from '../api';
import { PROMO_BONUS, REPLY_BONUS } from '../api/db';
import { Icon, Page } from '../components/bits';
import CameraCapture from '../components/CameraCapture';
import { ProductCard, PromoCard, ReportCard, ReservationTicket, TrustGauge } from '../components/cards';
import DemoGate from '../components/DemoGate';
import { fmtDate, gradeLabel, gradeOf, money } from '../lib/util';

export default function CabinetPage() {
  return (
    <DemoGate
      role="owner"
      title="Do'kon egasi kabineti"
      text="Mahsulotlarni katalogga qo'shing, xaridorlarning oldindan bronlarini 'Tayyor' qilib navbatsiz topshiring, 50% aksiyalar va MarketPlus orqali savdoni oshiring."
    >
      <Cabinet />
    </DemoGate>
  );
}

const TAGS = ['Muddati yaqin', 'Bugun pishgan', 'Mevalar', 'Shirinliklar', 'Dorixona', 'Boshqa'];
const CATEGORIES = ['Sut mahsulotlari', 'Non va pishiriq', 'Oziq-ovqat', 'Meva-sabzavot', "Go'sht mahsulotlari", 'Shirinliklar', 'Ichimliklar', 'Dorixona'];
const isoDate = (addDays: number) => new Date(Date.now() + addDays * 86_400_000).toISOString().slice(0, 10);

type CabTab = 'orders' | 'products' | 'promos' | 'reports';

function Cabinet() {
  const state = useDB();
  const [storeId, setStoreId] = useState(() => {
    try {
      return localStorage.getItem('sesreport-owner-store') || 's5';
    } catch {
      return 's5';
    }
  });
  const [tab, setTab] = useState<CabTab>('orders');
  const [subModal, setSubModal] = useState(false);

  const store = state.stores.find((s) => s.id === storeId) ?? state.stores[0];
  const sub = getStoreSubscription(state, store.id);
  const subscribed = hasActiveSubscription(state, store.id);

  const products = state.products.filter((p) => p.storeId === store.id);
  const activeProductCount = products.filter((p) => p.status === 'active').length;
  const reservations = state.reservations.filter((r) => r.storeId === store.id);
  const activeResCount = reservations.filter((r) => r.status === 'pending' || r.status === 'ready').length;
  const reports = sortByDate(state.reports.filter((r) => r.storeId === store.id && r.status !== 'rejected'));
  const promos = state.promos.filter((p) => p.storeId === store.id);
  const unanswered = reports.filter((r) => !r.reply).length;

  const choose = (id: string) => {
    setStoreId(id);
    try {
      localStorage.setItem('sesreport-owner-store', id);
    } catch {
      /* storage unavailable */
    }
  };

  return (
    <Page>
      <div className="wrap" style={{ paddingBottom: 96 }}>
        <section className="shero">
          <div>
            <span className="mono muted" style={{ fontSize: 13 }}>DO'KON EGASI KABINETI · CLICK & COLLECT</span>
            <label className="owner-pick">
              <select value={store.id} onChange={(e) => choose(e.target.value)} aria-label="Do'konni tanlash (demo)">
                {state.stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} {hasActiveSubscription(state, s.id) ? '(PRO Obuna)' : '(Obunasiz)'}
                  </option>
                ))}
              </select>
              <motion.h1 key={store.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>{store.name} ▾</motion.h1>
            </label>
            <div className="shero__meta">
              <span className="chip">{gradeOf(store.trust)} · {gradeLabel[gradeOf(store.trust)]}</span>
              <span className="chip" style={{ background: subscribed ? 'var(--fresh-soft)' : 'var(--mustard-soft)' }}>
                {subscribed ? '★ PRO Obuna faol' : `Obunasiz (${activeProductCount}/${FREE_PRODUCT_LIMIT} tovar)`}
              </span>
              <span className="chip">{store.address}</span>
              <Link className="chip" to={`/store/${store.id}`}>Doʻkon vitrinasi ↗</Link>
            </div>
          </div>
          <TrustGauge score={store.trust} />
        </section>

        <div className={`sub-banner ${subscribed ? 'sub-banner--pro' : 'sub-banner--free'}`}>
          <div>
            <div className="mono" style={{ fontSize: 12, fontWeight: 700 }}>
              {subscribed ? '★ OYLIK OBUNA REJIMI (CHEKSIZ VA BEPUL)' : '⚡ OBUNASIZ REJIM (PAY-PER-POST)'}
            </div>
            <div style={{ fontSize: 16, marginTop: 4, maxWidth: 680 }}>
              {subscribed && sub ? (
                <>
                  Obuna <b>{fmtDate(sub.endsAt)}</b> gacha faol: oddiy mahsulotlar va <b>50% chegirmali aksiyalarni</b>{' '}
                  cheksiz hamda <b>0 soʻm</b> evaziga joylashtira olasiz.
                </>
              ) : (
                <>
                  Oddiy mahsulotlar limiti: <b>{activeProductCount} / {FREE_PRODUCT_LIMIT} ta bepul</b>.{' '}
                  <b>50% chegirmali aksiya</b> joylash bir martalik <b>{money(PAY_PER_POST_PRICE)}</b> yoki Oylik PRO Obuna bilan <b>cheksiz bepul</b>!
                </>
              )}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {subscribed ? (
              <button
                type="button"
                className="btn btn--sm"
                onClick={() => db.expireSubscription(store.id)}
                title="Edge-case sinovi: obuna muddati bitganda tizim qanday ishlashini tekshirish"
              >
                ⏱ Obuna muddati bitishini sinash
              </button>
            ) : (
              <button type="button" className="btn btn--ink btn--sm" onClick={() => setSubModal(true)}>
                ★ Oylik Obuna olish · {money(SUBSCRIPTION_PRICE)}
              </button>
            )}
          </div>
        </div>

        <div className="tips" style={{ marginTop: 20 }}>
          <motion.div className="tip" whileHover={{ rotate: -1, y: -3 }}>
            <b>{activeResCount} ta bron</b> xaridorlar navbatsiz olib ketish uchun kutmoqda
            {activeResCount > 0 && <span className="tip__badge">Yigʻish kerak</span>}
          </motion.div>
          <motion.div className="tip" whileHover={{ rotate: 1, y: -3 }} style={{ background: 'var(--mustard)' }}>
            <b>⚡ MarketPlus</b> mahsulot va 50% aksiyalarni asosiy sahifa hamda Telegram kanallarda reklama qiladi
          </motion.div>
          <motion.div className="tip" whileHover={{ rotate: -1, y: -3 }} style={{ background: 'var(--paper)' }}>
            <b>+{REPLY_BONUS} / +{PROMO_BONUS} ball</b> shikoyatga javob va halol aksiya doʻkon ishonch darajasini oshiradi
            {unanswered > 0 && <span className="tip__badge">{unanswered} javobsiz</span>}
          </motion.div>
        </div>

        <div className="tabs" role="tablist" style={{ marginTop: 36, flexWrap: 'wrap' }}>
          {([
            ['orders', `Bronlar (${activeResCount}/${reservations.length})`],
            ['products', `Katalog (${products.length})`],
            ['promos', `Aksiya yorliqlari (${promos.length})`],
            ['reports', `Shikoyatlar (${reports.length})`],
          ] as const).map(([k, label]) => (
            <button key={k} role="tab" className="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
              {tab === k && <motion.span layoutId="cabtab" className="pill" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
              {label}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div key={tab + store.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.25 }}>
            {tab === 'orders' ? (
              <OrdersTab reservations={reservations} />
            ) : tab === 'products' ? (
              <ProductsTab
                storeId={store.id}
                products={products}
                subscribed={subscribed}
                onOpenSub={() => setSubModal(true)}
              />
            ) : tab === 'promos' ? (
              <PromoTab
                storeId={store.id}
                promos={promos}
                subscribed={subscribed}
                onOpenSub={() => setSubModal(true)}
              />
            ) : reports.length ? (
              <div className="reports-grid">
                {reports.map((r, i) => (
                  <ReportCard key={r.id} r={r} i={i}>
                    <ReplyBox r={r} />
                  </ReportCard>
                ))}
              </div>
            ) : (
              <div className="empty">Shikoyatlar yo'q — zo'r ish! 👏</div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {subModal && (
          <>
            <motion.div className="sheet-bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSubModal(false)} />
            <motion.div
              className="card modal-box"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
            >
              <span className="mp-badge">★ PRO OBUNA · 30 KUN</span>
              <h3 style={{ fontSize: 24, marginTop: 10 }}>{store.name} uchun Oylik Obuna</h3>
              <p className="muted" style={{ fontSize: 15, margin: '10px 0 16px' }}>
                Bir oy davomida oddiy mahsulotlar va <b>50% chegirmali aksiyalarni cheksiz va bepul</b> kiriting,
                shuningdek <b>MarketPlus</b> reklama blokida ustuvor koʻrining.
              </p>
              <div className="receipt" style={{ marginBottom: 16 }}>
                <div className="receipt__row"><span>Tarif</span><i /><b>PRO Oylik (30 kun)</b></div>
                <div className="receipt__row"><span>Mahsulot kiritish</span><i /><b>Cheksiz · 0 soʻm</b></div>
                <div className="receipt__row"><span>50% Aksiya eʼlonlari</span><i /><b>Cheksiz · 0 soʻm</b></div>
                <div className="receipt__row" style={{ fontSize: 17, marginTop: 6 }}>
                  <span><b>JAMI TOʻLOV</b></span><i /><b className="display">{money(SUBSCRIPTION_PRICE)}</b>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn--alarm"
                  onClick={() => {
                    db.subscribeStore(store.id);
                    setSubModal(false);
                  }}
                >
                  💳 Payme / Click orqali toʻlash va yoqish
                </button>
                <button type="button" className="btn" onClick={() => setSubModal(false)}>Bekor</button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </Page>
  );
}

function OrdersTab({ reservations }: { reservations: Reservation[] }) {
  const [filter, setFilter] = useState<'active' | 'all'>('active');
  const [pins, setPins] = useState<Record<string, string>>({});
  const [err, setErr] = useState<Record<string, string>>({});

  const list = reservations.filter((r) =>
    filter === 'all' ? true : r.status === 'pending' || r.status === 'ready',
  );

  return (
    <div>
      <div className="filters">
        <button type="button" className="chip" aria-pressed={filter === 'active'} onClick={() => setFilter('active')}>
          Faol bronlar ({reservations.filter((r) => r.status === 'pending' || r.status === 'ready').length})
        </button>
        <button type="button" className="chip" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
          Barcha tarix ({reservations.length})
        </button>
        <button
          type="button"
          className="chip"
          style={{ marginLeft: 'auto' }}
          onClick={() => db.expireOverdueReservations()}
        >
          ⏱ Kelmagan (muddati oʻtgan) bronlarni tozalash
        </button>
      </div>

      {list.length ? (
        <div className="tickets-grid">
          {list.map((res) => (
            <ReservationTicket key={res.id} res={res} mode="seller">
              {res.status === 'pending' && (
                <button
                  type="button"
                  className="btn btn--alarm btn--sm"
                  onClick={() => db.markReservationReady(res.id)}
                >
                  ✓ Paket yigʻildi — “TAYYOR” qilish
                </button>
              )}

              {(res.status === 'pending' || res.status === 'ready') && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', width: '100%', alignItems: 'center', marginTop: 4 }}>
                  <input
                    value={pins[res.id] ?? ''}
                    onChange={(e) => setPins({ ...pins, [res.id]: e.target.value })}
                    placeholder={`PIN (${res.code})`}
                    maxLength={6}
                    style={{
                      width: 118,
                      padding: '7px 10px',
                      border: '2px solid var(--ink)',
                      borderRadius: 999,
                      fontFamily: 'var(--f-mono)',
                      fontSize: 13,
                      background: 'var(--card)',
                    }}
                    aria-label="Xaridor PIN-kodi"
                  />
                  <button
                    type="button"
                    className="btn btn--ink btn--sm"
                    onClick={() => {
                      try {
                        const entered = (pins[res.id] || res.code).trim();
                        db.completeReservation(res.id, entered);
                        setErr({ ...err, [res.id]: '' });
                      } catch (ex) {
                        setErr({ ...err, [res.id]: ex instanceof Error ? ex.message : 'Xato PIN' });
                      }
                    }}
                  >
                    Topshirildi ✓
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm"
                    onClick={() => db.cancelReservation(res.id)}
                  >
                    Bekor qilish
                  </button>
                  {err[res.id] && (
                    <span className="mono" style={{ color: 'var(--alarm)', fontSize: 12, width: '100%' }}>
                      {err[res.id]}
                    </span>
                  )}
                </div>
              )}
            </ReservationTicket>
          ))}
        </div>
      ) : (
        <div className="empty">Hozircha faol bronlar yoʻq. Xaridorlar katalogdan bron qilishi bilan shu yerda koʻrinadi.</div>
      )}
    </div>
  );
}

function ProductsTab({
  storeId,
  products,
  subscribed,
  onOpenSub,
}: {
  storeId: string;
  products: Product[];
  subscribed: boolean;
  onOpenSub: () => void;
}) {
  const empty = {
    name: '',
    category: CATEGORIES[0],
    price: '',
    salePrice: '',
    saleHours: '24',
    stockQty: '15',
    unit: 'dona' as ProductUnit,
    image: '',
    video: '',
    marketPlus: false,
  };
  const [f, setF] = useState(empty);
  const [err, setErr] = useState('');
  const [payModal, setPayModal] = useState(false);
  const [camMode, setCamMode] = useState<'photo' | 'video' | null>(null);

  const priceNum = Number(f.price) || 0;
  const saleNum = Number(f.salePrice) || 0;
  const off = discountPercent(priceNum, saleNum || undefined);
  const is50Promo = off >= 50;
  const activeCount = products.filter((p) => p.status === 'active').length;
  const limitReached = !subscribed && activeCount >= FREE_PRODUCT_LIMIT;

  const doSave = (payPerPostPaid: boolean) => {
    try {
      db.addProduct(
        {
          storeId,
          name: f.name,
          category: f.category,
          price: priceNum,
          salePrice: saleNum > 0 ? saleNum : undefined,
          saleHours: Number(f.saleHours) || 24,
          stockQty: Number(f.stockQty) || 0,
          unit: f.unit,
          image: f.image || undefined,
          video: f.video || undefined,
          marketPlus: f.marketPlus,
        },
        { payPerPostPaid },
      );
      setF(empty);
      setErr('');
      setPayModal(false);
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Xatolik');
      setPayModal(false);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (f.name.trim().length < 2) return setErr('Mahsulot nomini kiriting');
    if (priceNum <= 0) return setErr('Asosiy narxni kiriting');
    if (saleNum > 0 && saleNum >= priceNum) return setErr("Aksiya narxi asosiy narxdan past bo'lishi kerak");
    if (limitReached) {
      return setErr(`Obunasiz rejimda ${FREE_PRODUCT_LIMIT} ta bepul tovar limiti to'ldi. Oylik PRO Obunani yoqing.`);
    }
    if (!subscribed && (is50Promo || f.marketPlus)) {
      setErr('');
      setPayModal(true);
      return;
    }
    doSave(false);
  };

  const oneTimeFee =
    (!subscribed && is50Promo ? PAY_PER_POST_PRICE : 0) + (!subscribed && f.marketPlus ? MARKET_PLUS_PRICE : 0);

  return (
    <div className="promo-editor">
      <form className="card form promo-form" onSubmit={submit}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <h3>Katalogga mahsulot qoʻshish</h3>
          <span className="mono" style={{ fontSize: 12 }}>
            {subscribed ? '★ Cheksiz (PRO)' : `Limit: ${activeCount}/${FREE_PRODUCT_LIMIT}`}
          </span>
        </div>

        <label>
          <span>Mahsulot nomi *</span>
          <input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Masalan: Qaymoq 20% 400g" maxLength={80} />
        </label>

        <div className="form__row">
          <label>
            <span>Kategoriya</span>
            <select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <div>
            <span className="mono muted" style={{ fontSize: 12, textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>
              Jonli rasm / video (galereya taqiqlangan)
            </span>
            <div className="live-media-row">
              <button type="button" className="btn btn--sm" onClick={() => setCamMode('photo')}>
                {Icon.camera} {f.image ? 'Rasmni qayta olish' : 'Jonli rasm'}
              </button>
              <button type="button" className="btn btn--sm" onClick={() => setCamMode('video')}>
                🎥 {f.video ? 'Videoni qayta olish' : 'Jonli video'}
              </button>
            </div>
          </div>
        </div>

        {(f.image || f.video) && (
          <div className="live-media-preview">
            {f.image && (
              <div className="live-media-preview__item">
                <img src={f.image} alt="Jonli rasm" />
                <button type="button" onClick={() => setF({ ...f, image: '' })} aria-label="Rasmni o'chirish">✕</button>
              </div>
            )}
            {f.video && (
              <div className="live-media-preview__item">
                <video src={f.video} controls playsInline />
                <button type="button" onClick={() => setF({ ...f, video: '' })} aria-label="Videoni o'chirish">✕</button>
              </div>
            )}
          </div>
        )}

        <div className="form__row">
          <label>
            <span>Asosiy narx (soʻm) *</span>
            <input inputMode="numeric" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} placeholder="30000" />
          </label>
          <label>
            <span>
              Aksiya narxi (ixtiyoriy){' '}
              {priceNum > 0 && (
                <button
                  type="button"
                  onClick={() => setF({ ...f, salePrice: String(Math.round(priceNum * 0.5)) })}
                  style={{ border: 0, background: 'var(--mustard)', borderRadius: 6, padding: '1px 6px', fontWeight: 700, fontSize: 11 }}
                >
                  −50% qoʻyish
                </button>
              )}
            </span>
            <input inputMode="numeric" value={f.salePrice} onChange={(e) => setF({ ...f, salePrice: e.target.value })} placeholder="15000 (50% aksiya)" />
          </label>
        </div>

        <div className="form__row">
          <label>
            <span>Qoldiq soni *</span>
            <input inputMode="numeric" value={f.stockQty} onChange={(e) => setF({ ...f, stockQty: e.target.value })} placeholder="20" />
          </label>
          <label>
            <span>Oʻlchov birligi</span>
            <select value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value as ProductUnit })}>
              <option value="dona">dona</option>
              <option value="kg">kg</option>
              <option value="litr">litr</option>
            </select>
          </label>
        </div>

        <label
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            padding: '12px 14px',
            border: '2px solid var(--ink)',
            borderRadius: 12,
            background: f.marketPlus ? 'var(--mustard-soft)' : 'var(--paper)',
            cursor: 'pointer',
          }}
        >
          <input
            type="checkbox"
            checked={f.marketPlus}
            onChange={(e) => setF({ ...f, marketPlus: e.target.checked })}
            style={{ width: 20, height: 20 }}
          />
          <div>
            <b style={{ display: 'flex', alignItems: 'center', gap: 6 }}>{Icon.bolt} MarketPlus targʻiboti</b>
            <div className="muted" style={{ fontSize: 13 }}>
              Asosiy sahifa vitrinasi, jonli lenta va Telegram aksiyalar kanalida reklama qilish{' '}
              {subscribed ? '(PRO obunada BEPUL)' : `(+${money(MARKET_PLUS_PRICE)})`}
            </div>
          </div>
        </label>

        {off > 0 && (
          <div
            className="mono"
            style={{
              fontSize: 13,
              padding: '10px 12px',
              borderRadius: 10,
              border: '1.5px solid var(--ink)',
              background: is50Promo ? 'var(--fresh-soft)' : 'var(--paper)',
            }}
          >
            Chegirma: <b>−{off}%</b> ({money(priceNum - saleNum)} tejam).{' '}
            {is50Promo &&
              (subscribed
                ? '★ PRO Obuna bilan 50% aksiya BEPUL!'
                : `⚡ Obunasiz rejim: bir martalik e'lon to'lovi ${money(PAY_PER_POST_PRICE)}`)}
          </div>
        )}

        {err && (
          <div className="wz-err" style={{ marginTop: 0 }}>
            {err}
            {limitReached && (
              <div style={{ marginTop: 8 }}>
                <button type="button" className="btn btn--ink btn--sm" onClick={onOpenSub}>
                  ★ Oylik Obunani yoqish
                </button>
              </div>
            )}
          </div>
        )}

        <button type="submit" className="btn btn--alarm" style={{ alignSelf: 'flex-start' }}>
          {!subscribed && oneTimeFee > 0
            ? `Toʻlash (${money(oneTimeFee)}) va Joylashtirish`
            : '+ Katalogga joylashtirish'}
        </button>
      </form>

      <div>
        <div className="mono muted" style={{ fontSize: 12, marginBottom: 12 }}>TARIF QOIDALARI ESLATMASI</div>
        <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <b>1. Oylik Obuna ({money(SUBSCRIPTION_PRICE)} / oy)</b>
            <p className="muted" style={{ margin: '4px 0 0', fontSize: 14 }}>
              Cheksiz mahsulotlar, cheksiz va bepul <b>50% chegirmali aksiyalar</b> hamda bepul <b>MarketPlus</b> targʻiboti.
            </p>
          </div>
          <div style={{ borderTop: '1.5px dashed var(--ink-3)', paddingTop: 12 }}>
            <b>2. Obunasiz rejim (Pay-per-post)</b>
            <p className="muted" style={{ margin: '4px 0 0', fontSize: 14 }}>
              <b>{FREE_PRODUCT_LIMIT} tagacha</b> oddiy mahsulot bepul. <b>50% chegirmali aksiya</b> joylash uchun bir martalik{' '}
              <b>{money(PAY_PER_POST_PRICE)}</b> toʻlov qilinadi.
            </p>
          </div>
          {!subscribed && (
            <button type="button" className="btn btn--ink btn--sm" style={{ alignSelf: 'flex-start' }} onClick={onOpenSub}>
              ★ Hozir PRO Obunaga oʻtish
            </button>
          )}
        </div>
      </div>

      <div style={{ gridColumn: '1 / -1' }}>
        <h3 style={{ margin: '20px 0 16px' }}>Doʻkon katalogidagi mahsulotlar ({products.length})</h3>
        {products.length ? (
          <div className="products-grid">
            {products.map((p, i) => (
              <ProductCard
                key={p.id}
                product={p}
                i={i}
                sellerActions={
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 'auto', paddingTop: 8, borderTop: '1.5px dashed var(--ink-3)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span className="mono" style={{ fontSize: 12 }}>Jami: <b>{p.stockQty}</b> ({availableStock(p)} erkin)</span>
                      <div className="qty-step">
                        <button type="button" onClick={() => db.adjustProductStock(p.id, -1)} disabled={p.stockQty <= p.reservedQty}>−</button>
                        <span className="mono">{p.stockQty}</span>
                        <button type="button" onClick={() => db.adjustProductStock(p.id, 1)}>+</button>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="chip"
                        style={{ fontSize: 12 }}
                        aria-pressed={Boolean(p.marketPlus)}
                        onClick={() => db.toggleProductMarketPlus(p.id)}
                      >
                        {Icon.bolt} {p.marketPlus ? 'MarketPlus Yoqilgan' : 'MarketPlus Yoqish'}
                      </button>
                      <button
                        type="button"
                        className="chip"
                        style={{ fontSize: 12, marginLeft: 'auto' }}
                        disabled={p.reservedQty > 0}
                        title={p.reservedQty > 0 ? 'Faol bronda band' : "Mahsulotni o'chirish"}
                        onClick={() => db.removeProduct(p.id)}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                }
              />
            ))}
          </div>
        ) : (
          <div className="empty">Katalogda hali mahsulot yoʻq. Yuqoridagi forma orqali birinchi tovarni qoʻshing!</div>
        )}
      </div>

      <AnimatePresence>
        {payModal && (
          <>
            <motion.div className="sheet-bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setPayModal(false)} />
            <motion.div
              className="card modal-box"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
            >
              <span className="mp-badge">PAY-PER-POST · BIR MARTALIK TOʻLOV</span>
              <h3 style={{ fontSize: 22, marginTop: 10 }}>50% Aksiya / MarketPlus toʻlovi</h3>
              <p className="muted" style={{ fontSize: 14, margin: '8px 0 14px' }}>
                Doʻkoningizda faol oylik obuna yoʻqligi sababli ushbu eʼlon uchun bir martalik toʻlov amalga oshiriladi:
              </p>
              <div className="receipt" style={{ marginBottom: 16 }}>
                <div className="receipt__row"><span>Mahsulot</span><i /><b>{f.name}</b></div>
                {is50Promo && (
                  <div className="receipt__row">
                    <span>50% Aksiya eʼloni (−{off}%)</span><i /><b className="mono">{money(PAY_PER_POST_PRICE)}</b>
                  </div>
                )}
                {f.marketPlus && (
                  <div className="receipt__row">
                    <span>⚡ MarketPlus reklama paketi</span><i /><b className="mono">{money(MARKET_PLUS_PRICE)}</b>
                  </div>
                )}
                <div className="receipt__row" style={{ fontSize: 17, marginTop: 6 }}>
                  <span><b>BIR MARTALIK JAMI</b></span><i /><b className="display">{money(oneTimeFee)}</b>
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <button type="button" className="btn btn--alarm" style={{ justifyContent: 'center' }} onClick={() => doSave(true)}>
                  💳 {money(oneTimeFee)} toʻlash va eʼlon qilish
                </button>
                <button
                  type="button"
                  className="btn btn--ink"
                  style={{ justifyContent: 'center' }}
                  onClick={() => {
                    setPayModal(false);
                    onOpenSub();
                  }}
                >
                  ★ Yoki Oylik PRO Obuna olish (Cheksiz bepul!)
                </button>
                <button type="button" className="btn btn--sm" style={{ justifyContent: 'center' }} onClick={() => setPayModal(false)}>
                  Bekor qilish
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {camMode !== null && (
          <CameraCapture
            mode={camMode}
            maxDurationSec={15}
            label={camMode === 'video' ? 'Mahsulot jonli videosi' : 'Mahsulot jonli rasmi'}
            hint={
              camMode === 'video'
                ? 'Mahsulotni jonli videoga oling (max 15 s) — galereya taqiqlangan'
                : "Mahsulotni hozir jonli suratga oling — galereyadan yuklab bo'lmaydi"
            }
            onClose={() => setCamMode(null)}
            onCapture={(s) => {
              if (camMode === 'video') setF((prev) => ({ ...prev, video: s.dataUrl }));
              else setF((prev) => ({ ...prev, image: s.dataUrl }));
              setCamMode(null);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function ReplyBox({ r }: { r: Report }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(r.reply?.text ?? '');
  if (!open)
    return (
      <button className="btn btn--sm" style={{ alignSelf: 'flex-start' }} onClick={() => setOpen(true)}>
        {r.reply ? '✎ Javobni tahrirlash' : '↩ Javob berish'}
      </button>
    );
  return (
    <motion.form
      className="form"
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      onSubmit={(e) => {
        e.preventDefault();
        db.reply(r.id, text);
        setOpen(false);
      }}
    >
      <textarea rows={3} value={text} autoFocus onChange={(e) => setText(e.target.value)} placeholder="Masalan: Mahsulot tokchadan olindi, xaridorga pul qaytarildi." maxLength={300} />
      <div style={{ display: 'flex', gap: 8 }}>
        <button className="btn btn--ink btn--sm" disabled={!text.trim()}>Yuborish</button>
        <button type="button" className="btn btn--sm" onClick={() => setOpen(false)}>Bekor</button>
      </div>
    </motion.form>
  );
}

function PromoTab({
  storeId,
  promos,
  subscribed,
  onOpenSub,
}: {
  storeId: string;
  promos: Promo[];
  subscribed: boolean;
  onOpenSub: () => void;
}) {
  const empty = { product: '', oldPrice: '', newPrice: '', bestBefore: isoDate(2), hours: '12', qty: '10', tag: TAGS[0], marketPlus: false };
  const [f, setF] = useState(empty);
  const [err, setErr] = useState('');
  const [payModal, setPayModal] = useState(false);

  const oldP = Number(f.oldPrice) || 0;
  const newP = Number(f.newPrice) || 0;
  const off = discountPercent(oldP, newP);
  const is50 = off >= 50;

  const draft: Promo = {
    id: 'preview',
    storeId,
    product: f.product || 'Mahsulot nomi',
    oldPrice: oldP || 20000,
    newPrice: newP || 10000,
    bestBefore: f.bestBefore,
    endsAt: new Date(Date.now() + (Number(f.hours) || 1) * 3_600_000).toISOString(),
    qty: Number(f.qty) || 1,
    tag: f.tag,
    marketPlus: f.marketPlus,
  };

  const publish = (payPerPostPaid: boolean) => {
    try {
      const { id: _omit, ...p } = { ...draft, product: f.product.trim() };
      void _omit;
      db.addPromo(p, { enforceTariff: true, payPerPostPaid });
      setF(empty);
      setErr('');
      setPayModal(false);
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Xatolik');
      setPayModal(false);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (f.product.trim().length < 2) return setErr('Mahsulot nomini yozing');
    if (!oldP || !newP) return setErr('Narxlarni kiriting');
    if (newP >= oldP) return setErr("Aksiya narxi eski narxdan past bo'lishi kerak");
    if (f.bestBefore < isoDate(0)) return setErr("Muddati o'tgan mahsulotni sotish mumkin emas!");
    if (!subscribed && is50) {
      setErr('');
      setPayModal(true);
      return;
    }
    publish(false);
  };

  return (
    <div className="promo-editor">
      <form className="card form promo-form" onSubmit={submit}>
        <h3>Yangi aksiya yorligʻi</h3>
        <label><span>Mahsulot *</span><input value={f.product} onChange={(e) => setF({ ...f, product: e.target.value })} placeholder="Yogurt 4×120g" maxLength={60} /></label>
        <div className="form__row">
          <label><span>Eski narx (so'm) *</span><input inputMode="numeric" value={f.oldPrice} onChange={(e) => setF({ ...f, oldPrice: e.target.value })} placeholder="28000" /></label>
          <label>
            <span>
              Aksiya narxi *{' '}
              {oldP > 0 && (
                <button
                  type="button"
                  onClick={() => setF({ ...f, newPrice: String(Math.round(oldP * 0.5)) })}
                  style={{ border: 0, background: 'var(--mustard)', borderRadius: 6, padding: '1px 6px', fontWeight: 700, fontSize: 11 }}
                >
                  −50%
                </button>
              )}
            </span>
            <input inputMode="numeric" value={f.newPrice} onChange={(e) => setF({ ...f, newPrice: e.target.value })} placeholder="14000" />
          </label>
        </div>
        <div className="form__row">
          <label><span>Yaroqli (gacha)</span><input type="date" min={isoDate(0)} value={f.bestBefore} onChange={(e) => setF({ ...f, bestBefore: e.target.value })} /></label>
          <label><span>Davomiyligi (soat)</span><input inputMode="numeric" value={f.hours} onChange={(e) => setF({ ...f, hours: e.target.value })} /></label>
        </div>
        <div className="form__row">
          <label><span>Soni (dona)</span><input inputMode="numeric" value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} /></label>
          <label><span>Teg</span><select value={f.tag} onChange={(e) => setF({ ...f, tag: e.target.value })}>{TAGS.map((t) => <option key={t}>{t}</option>)}</select></label>
        </div>
        <label style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <input type="checkbox" checked={f.marketPlus} onChange={(e) => setF({ ...f, marketPlus: e.target.checked })} style={{ width: 18, height: 18 }} />
          <span style={{ color: 'var(--ink)', fontWeight: 700 }}>⚡ MarketPlus reklama kanallarida chiqarish</span>
        </label>
        {oldP > 0 && newP > 0 && newP < oldP && (
          <div className="mono" style={{ fontSize: 13 }}>
            Chegirma: <b>−{off}%</b> · Xaridor tejaydi: <b>{money(oldP - newP)}</b>
            {is50 && (
              <div style={{ marginTop: 4, color: subscribed ? 'var(--fresh)' : 'var(--alarm)' }}>
                {subscribed
                  ? '★ PRO Obuna faol — 50% aksiya joylash BEPUL'
                  : `⚡ Obunasiz tarif — 50% aksiya uchun bir martalik to'lov: ${money(PAY_PER_POST_PRICE)}`}
              </div>
            )}
          </div>
        )}
        <AnimatePresence>{err && <motion.div className="wz-err" initial={{ opacity: 0 }} animate={{ opacity: 1, x: [0, -6, 6, 0] }} exit={{ opacity: 0 }}>{err}</motion.div>}</AnimatePresence>
        <button className="btn btn--alarm" style={{ alignSelf: 'flex-start' }}>
          {!subscribed && is50 ? `Toʻlash (${money(PAY_PER_POST_PRICE)}) va Eʼlon qilish` : "+ Aksiyani e'lon qilish"}
        </button>
      </form>
      <div>
        <div className="mono muted" style={{ fontSize: 12, marginBottom: 12 }}>OLDINDAN KO'RISH</div>
        <PromoCard key={draft.tag + draft.product.length + String(draft.marketPlus)} p={draft} />
      </div>
      <div style={{ gridColumn: '1 / -1' }}>
        <h3 style={{ margin: '24px 0 16px' }}>Faol aksiyalar</h3>
        {promos.length ? (
          <div className="promos-grid">
            <AnimatePresence>
              {promos.map((p, i) => (
                <motion.div key={p.id} layout exit={{ opacity: 0, scale: 0.8, rotate: 6 }}>
                  <PromoCard p={p} i={i} onRemove={() => db.removePromo(p.id)} />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        ) : (
          <div className="empty">Hali aksiya yo'q</div>
        )}
      </div>

      <AnimatePresence>
        {payModal && (
          <>
            <motion.div className="sheet-bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setPayModal(false)} />
            <motion.div className="card modal-box" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}>
              <span className="mp-badge">50% AKSIYA · PAY-PER-POST</span>
              <h3 style={{ fontSize: 22, marginTop: 10 }}>Bir martalik aksiya toʻlovi</h3>
              <div className="receipt" style={{ margin: '14px 0 16px' }}>
                <div className="receipt__row"><span>Aksiya</span><i /><b>{f.product} (−{off}%)</b></div>
                <div className="receipt__row"><span>Bir martalik toʻlov</span><i /><b className="display">{money(PAY_PER_POST_PRICE)}</b></div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <button type="button" className="btn btn--alarm" style={{ justifyContent: 'center' }} onClick={() => publish(true)}>
                  💳 {money(PAY_PER_POST_PRICE)} toʻlash va chiqarish
                </button>
                <button type="button" className="btn btn--ink" style={{ justifyContent: 'center' }} onClick={() => { setPayModal(false); onOpenSub(); }}>
                  ★ Oylik PRO Obuna olish (Cheksiz bepul)
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
