import { AnimatePresence, motion } from 'framer-motion';
import 'leaflet/dist/leaflet.css';
import { useState } from 'react';
import { MapContainer, Marker, TileLayer } from 'react-leaflet';
import { Link, useParams } from 'react-router-dom';
import { sortByDate, useDB } from '../api';
import { Icon, Page, Reveal } from '../components/bits';
import { PromoCard, ReportCard, TrustGauge } from '../components/cards';
import { gradeColor, gradeLabel, gradeOf, kindLabel } from '../lib/util';
import { ATTR, pinIcon, TILE } from '../lib/map';

export default function StorePage() {
  const { id = '' } = useParams();
  const db = useDB();
  const store = db.stores.find((s) => s.id === id);
  const reports = sortByDate(db.reports.filter((r) => r.storeId === id));
  const promos = db.promos.filter((p) => p.storeId === id);
  const [tab, setTab] = useState<'reports' | 'promos'>('reports');

  if (!store)
    return (
      <Page>
        <div className="wrap phead">
          <h1>Do'kon topilmadi</h1>
          <p><Link to="/map" className="btn" style={{ marginTop: 20 }}>Xaritaga qaytish</Link></p>
        </div>
      </Page>
    );

  const g = gradeOf(store.trust);
  return (
    <Page>
      <div className="wrap">
        <section className="shero">
          <div>
            <Link to="/map" className="mono muted" style={{ fontSize: 13 }}>← XARITA</Link>
            <motion.h1 initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} style={{ marginTop: 14 }}>
              {store.name}
            </motion.h1>
            <div className="shero__meta">
              <span className="chip">{kindLabel[store.kind]}</span>
              <span className="chip">📍 {store.address}, {store.district}</span>
              <span className="chip">🕘 {store.openHours}</span>
              <motion.span
                className="chip"
                style={{ background: gradeColor[g], color: g === 'D' ? 'var(--paper)' : 'var(--ink)' }}
                initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: -3 }} transition={{ delay: 0.5, type: 'spring' }}
              >
                {g} · {gradeLabel[g]}
              </motion.span>
            </div>
          </div>
          <TrustGauge score={store.trust} />
        </section>

        <div className="sstats">
          {[
            { n: store.reportsTotal, l: 'Jami shikoyat' },
            { n: store.reportsVerified, l: 'Tasdiqlangan', c: 'var(--alarm)' },
            { n: `${store.trend > 0 ? '+' : ''}${store.trend}`, l: '30 kunlik trend', c: store.trend < 0 ? 'var(--alarm)' : 'var(--fresh)' },
            { n: promos.length, l: 'Faol aksiya', c: 'var(--fresh)' },
          ].map((s, i) => (
            <Reveal key={s.l} delay={i * 0.06} className="card sstat">
              <b style={{ color: s.c }}>{s.n}</b>
              <span>{s.l}</span>
            </Reveal>
          ))}
        </div>

        <div style={{ display: 'grid', gap: 24, gridTemplateColumns: 'minmax(0,1fr)', marginBottom: 48 }}>
          <Reveal className="minimap">
            <MapContainer center={[store.lat, store.lng]} zoom={15} zoomControl={false} scrollWheelZoom={false} dragging={false} style={{ height: '100%' }}>
              <TileLayer url={TILE} attribution={ATTR} />
              <Marker position={[store.lat, store.lng]} icon={pinIcon(store, true)} />
            </MapContainer>
          </Reveal>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <div className="tabs" role="tablist">
            {([['reports', `Shikoyatlar (${reports.length})`], ['promos', `Aksiyalar (${promos.length})`]] as const).map(([k, label]) => (
              <button key={k} role="tab" className="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
                {tab === k && <motion.span layoutId="storetab" className="pill" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
                {label}
              </button>
            ))}
          </div>
          <Link to={`/report?store=${store.id}`} className="btn btn--alarm btn--sm" style={{ marginBottom: 28 }}>
            {Icon.send} Bu do'kon haqida xabar berish
          </Link>
        </div>

        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.3 }} style={{ paddingBottom: 96 }}>
            {tab === 'reports' ? (
              reports.length ? (
                <div className="reports-grid">{reports.map((r, i) => <ReportCard key={r.id} r={r} i={i} />)}</div>
              ) : (
                <div className="empty">Bu do'kon bo'yicha shikoyatlar yo'q. 👏</div>
              )
            ) : promos.length ? (
              <div className="promos-grid">{promos.map((p, i) => <PromoCard key={p.id} p={p} i={i} />)}</div>
            ) : (
              <div className="empty">Hozircha aksiyalar yo'q.</div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </Page>
  );
}
