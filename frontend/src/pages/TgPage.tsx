import { AnimatePresence, motion } from 'framer-motion';
import 'leaflet/dist/leaflet.css';
import { useEffect, useMemo, useState } from 'react';
import { MapContainer, Marker, TileLayer } from 'react-leaflet';
import { db, useDB, type Promo, type Store } from '../api';
import { Grade, Icon } from '../components/bits';
import { ProductCard, PromoCard, ReservationTicket } from '../components/cards';
import CartDrawer from '../components/CartDrawer';
import ReportWizard from '../components/ReportWizard';
import { ATTR, CITY_CENTER, meIcon, pinIcon, TILE } from '../lib/map';
import { insideTelegram, loadTelegram, type TgWebApp } from '../lib/telegram';
import { fmtKm, gradeLabel, gradeOf, haversineKm, kindLabel } from '../lib/util';

type Tab = 'near' | 'market' | 'promos' | 'report';

export default function TgPage() {
  const { stores, promos, reports, products, cart, reservations } = useDB();
  const [tg, setTg] = useState<TgWebApp | null>(null);
  const [tab, setTab] = useState<Tab>(() => (new URLSearchParams(location.search).get('tab') as Tab) || 'near');
  const [me, setMe] = useState<[number, number] | null>(null);
  const [open, setOpen] = useState<Store | null>(null);
  const [reportStore, setReportStore] = useState<string | undefined>();
  const [marketStore, setMarketStore] = useState<string>('all');
  const [cartOpen, setCartOpen] = useState(false);
  const [cartStore, setCartStore] = useState<string | undefined>();
  const [quickPromo, setQuickPromo] = useState<Promo | null>(null);

  useEffect(() => {
    loadTelegram().then((w) => {
      if (!w) return;
      w.ready();
      w.expand();
      w.setHeaderColor?.('#f4efe6');
      w.setBackgroundColor?.('#f4efe6');
      setTg(w);
    });
    navigator.geolocation?.getCurrentPosition((p) => setMe([p.coords.latitude, p.coords.longitude]), () => {}, { timeout: 6000 });
    fetch('/api/stores')
      .then((r) => (r.ok ? r.json() : []))
      .then((l: Store[]) => Array.isArray(l) && db.mergeStores(l))
      .catch(() => {});
  }, []);

  const near = useMemo(
    () => stores.map((s) => ({ s, km: haversineKm(me ?? CITY_CENTER, [s.lat, s.lng]) })).sort((a, b) => a.km - b.km),
    [stores, me],
  );

  const activeProducts = useMemo(
    () => products.filter((p) => p.status === 'active' && (marketStore === 'all' || p.storeId === marketStore)),
    [products, marketStore],
  );

  const cartQty = cart.reduce((a, c) => a + c.qty, 0);
  const activeReservations = reservations.filter((r) => r.status === 'pending' || r.status === 'ready');

  const switchTab = (t: Tab) => {
    tg?.HapticFeedback?.selectionChanged();
    setTab(t);
  };

  const name = tg?.initDataUnsafe?.user?.first_name;

  return (
    <div className="tgapp">
      <header className="tgapp__head">
        <span className="logo__mark" style={{ width: 30, height: 30, fontSize: 12 }}>S!</span>
        <div style={{ flex: 1 }}>
          <b>{name ? `Salom, ${name}!` : 'SesReport · Bozor'}</b>
          <div className="mono" style={{ fontSize: 11, color: 'var(--ink-2)' }}>{insideTelegram(tg) ? 'TELEGRAM WEB APP' : 'DEMO · BRAUZERDA'}</div>
        </div>
        <button
          type="button"
          className="btn btn--sm"
          onClick={() => {
            setQuickPromo(null);
            setCartOpen(true);
          }}
        >
          {Icon.bag} {cartQty}
        </button>
      </header>

      <AnimatePresence mode="wait">
        <motion.main key={tab} className="tgapp__body" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.22 }}>
          {tab === 'near' && (
            <>
              <div className="tgapp__map">
                <MapContainer center={me ?? CITY_CENTER} zoom={14} zoomControl={false} attributionControl={false}>
                  <TileLayer url={TILE} attribution={ATTR} />
                  {me && <Marker position={me} icon={meIcon} />}
                  {stores.map((s) => <Marker key={s.id} position={[s.lat, s.lng]} icon={pinIcon(s, open?.id === s.id)} eventHandlers={{ click: () => setOpen(s) }} />)}
                </MapContainer>
              </div>
              <h2 className="tgapp__h">Yaqin do'konlar</h2>
              <div className="card" style={{ overflow: 'hidden' }}>
                {near.map(({ s, km }, i) => (
                  <motion.button key={s.id} className="srow" onClick={() => setOpen(s)} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0, transition: { delay: i * 0.03 } }}>
                    <Grade score={s.trust} size="sm" />
                    <span>
                      <div className="srow__name">{s.name}</div>
                      <div className="srow__sub">{kindLabel[s.kind]} · {s.district}</div>
                    </span>
                    <span className="srow__km">{fmtKm(km)}</span>
                  </motion.button>
                ))}
              </div>
            </>
          )}

          {tab === 'market' && (
            <>
              {activeReservations.length > 0 && (
                <div style={{ marginBottom: 20 }}>
                  <h2 className="tgapp__h" style={{ marginTop: 4 }}>Faol bronlarim ({activeReservations.length})</h2>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    {activeReservations.map((res) => (
                      <ReservationTicket key={res.id} res={res} mode="buyer" />
                    ))}
                  </div>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, margin: '8px 0 14px' }}>
                <h2 className="tgapp__h" style={{ margin: 0 }}>Katalog</h2>
                <select className="chip" value={marketStore} onChange={(e) => setMarketStore(e.target.value)}>
                  <option value="all">Barcha doʻkonlar</option>
                  {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="products-grid">
                {activeProducts.map((p, i) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    i={i}
                    onOpenCart={(sid) => {
                      setQuickPromo(null);
                      setCartStore(sid);
                      setCartOpen(true);
                    }}
                  />
                ))}
              </div>
            </>
          )}

          {tab === 'promos' && (
            <>
              <h2 className="tgapp__h">50% Aksiyalar</h2>
              <div className="promos-grid">
                {promos.filter((p) => !p.pausedBySub).map((p, i) => (
                  <PromoCard
                    key={p.id}
                    p={p}
                    i={i}
                    onReserve={(pr) => {
                      setQuickPromo(pr);
                      setCartStore(pr.storeId);
                      setCartOpen(true);
                    }}
                  />
                ))}
              </div>
            </>
          )}

          {tab === 'report' && (
            <>
              <h2 className="tgapp__h">Xabar berish</h2>
              <ReportWizard
                key={reportStore ?? 'none'}
                mode="tg"
                initialStore={reportStore}
                tg={insideTelegram(tg) ? tg : null}
                onDone={() => tg?.HapticFeedback?.notificationOccurred('success')}
              />
            </>
          )}
        </motion.main>
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <>
            <motion.div className="sheet-bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(null)} />
            <motion.div
              className="sheet"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              drag="y"
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.6 }}
              onDragEnd={(_, i) => i.offset.y > 80 && setOpen(null)}
            >
              <div className="sheet__grip" />
              <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                <Grade score={open.trust} size="lg" />
                <div>
                  <h3 style={{ fontSize: 22 }}>{open.name}</h3>
                  <div className="muted" style={{ fontSize: 14 }}>{open.address}</div>
                  <div className="mono" style={{ fontSize: 13, marginTop: 4 }}>{open.trust}/100 · {gradeLabel[gradeOf(open.trust)]}</div>
                </div>
              </div>
              <div className="sheet__stats">
                <div><b>{products.filter((p) => p.storeId === open.id && p.status === 'active').length}</b><span>tovar</span></div>
                <div><b>{promos.filter((p) => p.storeId === open.id && !p.pausedBySub).length}</b><span>aksiya</span></div>
                <div><b>{reports.filter((r) => r.storeId === open.id && r.status === 'verified').length}</b><span>shikoyat</span></div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <button
                  className="btn btn--ink"
                  style={{ width: '100%', justifyContent: 'center' }}
                  onClick={() => {
                    setMarketStore(open.id);
                    setTab('market');
                    setOpen(null);
                  }}
                >
                  {Icon.bag} Doʻkondan oldindan bron qilish
                </button>
                <button className="btn btn--alarm" style={{ width: '100%', justifyContent: 'center' }} onClick={() => { setReportStore(open.id); setTab('report'); setOpen(null); }}>
                  {Icon.send} Shu do'kon haqida xabar berish
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <nav className="tgapp__tabs" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
        {([
          ['near', "Do'kon", Icon.pin],
          ['market', 'Bron', Icon.bag],
          ['promos', 'Aksiya', '%'],
          ['report', 'Xabar', Icon.camera],
        ] as const).map(([k, l, ic]) => (
          <button key={k} onClick={() => switchTab(k)} aria-current={tab === k}>
            {tab === k && <motion.span layoutId="tgtab" className="tgapp__pill" transition={{ type: 'spring', stiffness: 500, damping: 36 }} />}
            <span className="tgapp__ic">{ic}</span>
            {l}
          </button>
        ))}
      </nav>

      <CartDrawer
        open={cartOpen}
        initialStoreId={cartStore}
        quickPromo={quickPromo}
        onClose={() => {
          setCartOpen(false);
          setQuickPromo(null);
        }}
      />
    </div>
  );
}
