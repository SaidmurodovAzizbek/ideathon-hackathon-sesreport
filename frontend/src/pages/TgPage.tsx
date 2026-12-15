import { AnimatePresence, motion } from 'framer-motion';
import 'leaflet/dist/leaflet.css';
import { useEffect, useMemo, useState } from 'react';
import { MapContainer, Marker, TileLayer } from 'react-leaflet';
import { db, useDB, type Store } from '../api';
import { Grade, Icon } from '../components/bits';
import { PromoCard } from '../components/cards';
import ReportWizard from '../components/ReportWizard';
import { ATTR, meIcon, pinIcon, CITY_CENTER, TILE } from '../lib/map';
import { insideTelegram, loadTelegram, type TgWebApp } from '../lib/telegram';
import { fmtKm, gradeLabel, gradeOf, haversineKm, kindLabel } from '../lib/util';

type Tab = 'near' | 'promos' | 'report';

export default function TgPage() {
  const { stores, promos, reports } = useDB();
  const [tg, setTg] = useState<TgWebApp | null>(null);
  const [tab, setTab] = useState<Tab>(() => (new URLSearchParams(location.search).get('tab') as Tab) || 'near');
  const [me, setMe] = useState<[number, number] | null>(null);
  const [open, setOpen] = useState<Store | null>(null);
  const [reportStore, setReportStore] = useState<string | undefined>();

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
    // botda foydalanuvchilar qo'shgan yangi do'konlar
    fetch('/api/stores')
      .then((r) => (r.ok ? r.json() : []))
      .then((l: Store[]) => Array.isArray(l) && db.mergeStores(l))
      .catch(() => {});
  }, []);

  const near = useMemo(
    () => stores.map((s) => ({ s, km: haversineKm(me ?? CITY_CENTER, [s.lat, s.lng]) })).sort((a, b) => a.km - b.km),
    [stores, me],
  );

  const switchTab = (t: Tab) => {
    tg?.HapticFeedback?.selectionChanged();
    setTab(t);
  };

  const name = tg?.initDataUnsafe?.user?.first_name;

  return (
    <div className="tgapp">
      <header className="tgapp__head">
        <span className="logo__mark" style={{ width: 30, height: 30, fontSize: 12 }}>S!</span>
        <div>
          <b>{name ? `Salom, ${name}!` : 'SesReport'}</b>
          <div className="mono" style={{ fontSize: 11, color: 'var(--ink-2)' }}>{insideTelegram(tg) ? 'TELEGRAM WEB APP' : 'DEMO · BRAUZERDA'}</div>
        </div>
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

          {tab === 'promos' && (
            <>
              <h2 className="tgapp__h">Aksiyalar</h2>
              <div className="promos-grid">{promos.map((p, i) => <PromoCard key={p.id} p={p} i={i} />)}</div>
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
                <div><b>{reports.filter((r) => r.storeId === open.id && r.status === 'verified').length}</b><span>tasdiqlangan</span></div>
                <div><b>{reports.filter((r) => r.storeId === open.id && r.status === 'pending').length}</b><span>tekshiruvda</span></div>
                <div><b>{promos.filter((p) => p.storeId === open.id).length}</b><span>aksiya</span></div>
              </div>
              <button className="btn btn--alarm" style={{ width: '100%', justifyContent: 'center' }} onClick={() => { setReportStore(open.id); setTab('report'); setOpen(null); }}>
                {Icon.send} Shu do'kon haqida xabar berish
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <nav className="tgapp__tabs">
        {([['near', "Do'konlar", Icon.pin], ['promos', 'Aksiyalar', '%'], ['report', 'Xabar', Icon.camera]] as const).map(([k, l, ic]) => (
          <button key={k} onClick={() => switchTab(k)} aria-current={tab === k}>
            {tab === k && <motion.span layoutId="tgtab" className="tgapp__pill" transition={{ type: 'spring', stiffness: 500, damping: 36 }} />}
            <span className="tgapp__ic">{ic}</span>
            {l}
          </button>
        ))}
      </nav>
    </div>
  );
}
