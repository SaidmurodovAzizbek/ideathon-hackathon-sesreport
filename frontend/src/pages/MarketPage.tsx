import { AnimatePresence, motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  availableStock,
  db,
  discountPercent,
  isSaleActive,
  useDB,
} from '../api';
import { Icon, Page, Reveal } from '../components/bits';
import { ProductCard, ReservationTicket } from '../components/cards';
import { money } from '../lib/util';

export default function MarketPage({ onOpenCart }: { onOpenCart: (storeId?: string) => void }) {
  const state = useDB();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'orders' ? 'orders' : 'catalog';

  const [q, setQ] = useState('');
  const [storeFilter, setStoreFilter] = useState(params.get('store') || 'all');
  const [catFilter, setCatFilter] = useState('all');
  const [only50, setOnly50] = useState(false);
  const [onlyMarketPlus, setOnlyMarketPlus] = useState(false);
  const [orderErr, setOrderErr] = useState('');

  const activeProducts = useMemo(
    () => state.products.filter((p) => p.status === 'active'),
    [state.products],
  );

  const marketPlusFeatured = useMemo(
    () => activeProducts.filter((p) => p.marketPlus && availableStock(p) > 0),
    [activeProducts],
  );

  const categories = useMemo(
    () => ['all', ...new Set(activeProducts.map((p) => p.category))],
    [activeProducts],
  );

  const storesWithProducts = useMemo(() => {
    const ids = new Set(activeProducts.map((p) => p.storeId));
    return state.stores.filter((s) => ids.has(s.id));
  }, [activeProducts, state.stores]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return activeProducts
      .filter((p) => {
        if (storeFilter !== 'all' && p.storeId !== storeFilter) return false;
        if (catFilter !== 'all' && p.category !== catFilter) return false;
        if (only50 && (!isSaleActive(p) || discountPercent(p.price, p.salePrice) < 50)) return false;
        if (onlyMarketPlus && !p.marketPlus) return false;
        if (query) {
          const stName = state.stores.find((s) => s.id === p.storeId)?.name.toLowerCase() ?? '';
          return p.name.toLowerCase().includes(query) || p.category.toLowerCase().includes(query) || stName.includes(query);
        }
        return true;
      })
      .sort((a, b) => Number(Boolean(b.marketPlus)) - Number(Boolean(a.marketPlus)));
  }, [activeProducts, storeFilter, catFilter, only50, onlyMarketPlus, q, state.stores]);

  const activeOrders = state.reservations.filter((r) => r.status === 'pending' || r.status === 'ready');
  const cartTotalQty = state.cart.reduce((a, c) => a + c.qty, 0);

  const switchTab = (next: 'catalog' | 'orders') => {
    const p = new URLSearchParams(params);
    if (next === 'orders') p.set('tab', 'orders');
    else p.delete('tab');
    setParams(p);
  };

  return (
    <Page>
      <div className="wrap" style={{ paddingBottom: 96 }}>
        <header className="phead" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'end', gap: 24, flexWrap: 'wrap' }}>
          <div>
            <span className="eyebrow">
              <span className="dot" style={{ background: 'var(--fresh)' }} /> Click & Collect · Yetkazib berishsiz mahalliy bozor
            </span>
            <motion.h1 initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} style={{ marginTop: 16 }}>
              Oldindan bron.<br />
              <span style={{ color: 'var(--alarm)' }}>Navbatsiz oling.</span>
            </motion.h1>
            <p>
              Yaqin doʻkondagi bor mahsulotlarni onlayn koʻring, borish vaqtingizga (masalan, <b>17:00</b>) bron qiling va
              tayyor paketni navbat kutmasdan olib keting.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn--alarm" onClick={() => onOpenCart()}>
              {Icon.bag} Bron savati ({cartTotalQty})
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => switchTab(tab === 'orders' ? 'catalog' : 'orders')}
            >
              {tab === 'orders' ? '← Katalogga qaytish' : `Mening bronlarim (${activeOrders.length})`}
            </button>
          </div>
        </header>

        <div className="tabs" role="tablist">
          {([
            ['catalog', `Do'konlar katalogi (${activeProducts.length})`],
            ['orders', `Mening bronlarim (${state.reservations.length})`],
          ] as const).map(([k, label]) => (
            <button key={k} role="tab" className="tab" aria-selected={tab === k} onClick={() => switchTab(k)}>
              {tab === k && <motion.span layoutId="mktab" className="pill" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
              {label}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          {tab === 'catalog' ? (
            <motion.div
              key="catalog"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
            >
              {marketPlusFeatured.length > 0 && !onlyMarketPlus && storeFilter === 'all' && !q && (
                <Reveal className="mp-showcase">
                  <div className="mp-showcase__head">
                    <div>
                      <span className="mp-badge" style={{ fontSize: 12 }}>{Icon.bolt} MarketPlus Vitrinasi</span>
                      <h3 style={{ fontSize: 24, marginTop: 8 }}>Kunning qaynoq 50% aksiya va takliflari</h3>
                    </div>
                    <span className="mono muted" style={{ fontSize: 12 }}>
                      Asosiy sahifa + Telegram reklama kanallarida faol
                    </span>
                  </div>
                  <div className="mp-showcase__rail">
                    {marketPlusFeatured.slice(0, 4).map((p) => {
                      const st = state.stores.find((s) => s.id === p.storeId);
                      const off = discountPercent(p.price, p.salePrice);
                      return (
                        <div key={p.id} className="mp-mini">
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                            <span className="mono" style={{ fontSize: 11 }}>{st?.name}</span>
                            {off > 0 && <b style={{ color: 'var(--alarm)', fontFamily: 'var(--f-mono)', fontSize: 12 }}>−{off}%</b>}
                          </div>
                          <div style={{ fontWeight: 700, margin: '4px 0' }}>{p.name}</div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto' }}>
                            <b className="display" style={{ fontSize: 18 }}>{money(p.salePrice ?? p.price)}</b>
                            <button
                              type="button"
                              className="btn btn--ink btn--sm"
                              onClick={() => {
                                db.addToCart(p.id, 1);
                                onOpenCart(p.storeId);
                              }}
                            >
                              Bron +
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Reveal>
              )}

              <div className="filters" style={{ marginTop: 24 }}>
                <input
                  className="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Mahsulot yoki do'kon qidirish (masalan: sut, non, Bodom Market)..."
                />
                <select
                  className="chip"
                  value={storeFilter}
                  onChange={(e) => setStoreFilter(e.target.value)}
                  aria-label="Do'kon bo'yicha saralash"
                >
                  <option value="all">🏪 Barcha doʻkonlar ({storesWithProducts.length})</option>
                  {storesWithProducts.map((s) => (
                    <option key={s.id} value={s.id}>{s.name} ({s.district})</option>
                  ))}
                </select>
                <button
                  type="button"
                  className="chip"
                  aria-pressed={only50}
                  onClick={() => setOnly50((v) => !v)}
                >
                  🔥 50% Chegirma
                </button>
                <button
                  type="button"
                  className="chip"
                  aria-pressed={onlyMarketPlus}
                  onClick={() => setOnlyMarketPlus((v) => !v)}
                >
                  ⚡ MarketPlus
                </button>
              </div>

              <div className="filters" style={{ marginTop: -12 }}>
                {categories.map((c) => (
                  <button key={c} type="button" className="chip" aria-pressed={catFilter === c} onClick={() => setCatFilter(c)}>
                    {c === 'all' ? 'Barcha kategoriyalar' : c}
                  </button>
                ))}
              </div>

              {filtered.length ? (
                <div className="products-grid">
                  {filtered.map((p, i) => (
                    <ProductCard key={p.id} product={p} i={i} onOpenCart={(sid) => onOpenCart(sid)} />
                  ))}
                </div>
              ) : (
                <div className="empty">Tanlangan filtr boʻyicha mahsulot topilmadi.</div>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="orders"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
                <p className="muted" style={{ margin: 0 }}>
                  Doʻkonga borganda <b>4-xonali PIN-kodni</b> koʻrsating va tayyor yigʻilgan mahsulotlarni navbatsiz oling.
                </p>
                <button
                  type="button"
                  className="btn btn--sm"
                  onClick={() => db.expireOverdueReservations()}
                  title="Vaqti o'tgan bronlarni tekshirish va band qoldiqni bo'shatish"
                >
                  ⏱ Muddati oʻtgan bronlarni yangilash
                </button>
              </div>

              {orderErr && <div className="wz-err" style={{ marginBottom: 16 }}>{orderErr}</div>}

              {state.reservations.length ? (
                <div className="tickets-grid">
                  {state.reservations.map((res) => (
                    <ReservationTicket key={res.id} res={res} mode="buyer">
                      {(res.status === 'pending' || res.status === 'ready') && (
                        <>
                          {res.paymentStatus === 'unpaid' && (
                            <button
                              type="button"
                              className="btn btn--ink btn--sm"
                              onClick={() => db.payReservationOnline(res.id)}
                            >
                              💳 Ilovada hozir toʻlash
                            </button>
                          )}
                          {!res.extended && (
                            <button
                              type="button"
                              className="btn btn--sm"
                              onClick={() => {
                                try {
                                  db.extendReservation(res.id);
                                  setOrderErr('');
                                } catch (ex) {
                                  setOrderErr(ex instanceof Error ? ex.message : '');
                                }
                              }}
                            >
                              +30 daq kechikaman
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn--sm"
                            onClick={() => db.cancelReservation(res.id)}
                          >
                            ✕ Bronni bekor qilish
                          </button>
                        </>
                      )}
                    </ReservationTicket>
                  ))}
                </div>
              ) : (
                <div className="empty">Hozircha bronlar yoʻq. Katalogdan mahsulot tanlab oldindan bron qiling!</div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Page>
  );
}
