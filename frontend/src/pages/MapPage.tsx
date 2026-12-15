import { AnimatePresence, motion } from 'framer-motion';
import 'leaflet/dist/leaflet.css';
import { useEffect, useMemo, useState } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { Link } from 'react-router-dom';
import { useDB, type Grade as G, type Store } from '../api';
import { Grade, Icon } from '../components/bits';
import { ATTR, meIcon, pinIcon, CITY_CENTER, TILE } from '../lib/map';
import { fmtKm, gradeColor, gradeLabel, gradeOf, haversineKm, kindLabel } from '../lib/util';

function FlyTo({ target }: { target: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (target) map.flyTo(target, Math.max(map.getZoom(), 14), { duration: 0.9 });
  }, [target, map]);
  return null;
}

export default function MapPage() {
  const { stores } = useDB();
  const [me, setMe] = useState<[number, number] | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [fly, setFly] = useState<[number, number] | null>(null);
  const [q, setQ] = useState('');
  const [grades, setGrades] = useState<G[]>([]);
  const [locating, setLocating] = useState(false);

  const origin = me ?? CITY_CENTER;
  const list = useMemo(
    () =>
      stores
        .map((s) => ({ s, km: haversineKm(origin, [s.lat, s.lng]) }))
        .filter(({ s }) => (!grades.length || grades.includes(gradeOf(s.trust))) && (s.name + s.district + s.address).toLowerCase().includes(q.toLowerCase()))
        .sort((a, b) => a.km - b.km),
    [stores, origin, grades, q],
  );

  const locate = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const c: [number, number] = [p.coords.latitude, p.coords.longitude];
        setMe(c);
        setFly(c);
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const select = (s: Store) => {
    setActive(s.id);
    setFly([s.lat, s.lng]);
  };

  return (
    <motion.main className="mapview" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <aside className="mapview__side">
        <div className="mapview__top">
          <h1>Yaqin do'konlar</h1>
          <input className="search" placeholder="Do'kon, tuman yoki manzil…" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="filters" style={{ margin: 0 }}>
            {(['A', 'B', 'C', 'D'] as G[]).map((g) => (
              <button
                key={g}
                className="chip"
                aria-pressed={grades.includes(g)}
                onClick={() => setGrades((v) => (v.includes(g) ? v.filter((x) => x !== g) : [...v, g]))}
                title={gradeLabel[g]}
              >
                <span style={{ width: 10, height: 10, borderRadius: 99, background: gradeColor[g], border: '1.5px solid currentColor' }} />
                {g}
              </button>
            ))}
            <span className="mono muted" style={{ fontSize: 12, marginLeft: 'auto' }}>{list.length} ta</span>
          </div>
        </div>
        <div className="mapview__list">
          <AnimatePresence initial={false}>
            {list.map(({ s, km }, i) => (
              <motion.button
                key={s.id}
                layout
                className="srow"
                aria-current={active === s.id}
                onClick={() => select(s)}
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0, transition: { delay: i * 0.03 } }}
                exit={{ opacity: 0, x: 16 }}
              >
                <Grade score={s.trust} />
                <span>
                  <div className="srow__name">{s.name}</div>
                  <div className="srow__sub">{kindLabel[s.kind]} · {s.address}</div>
                </span>
                <span style={{ textAlign: 'right' }}>
                  <div className="srow__km">{fmtKm(km)}</div>
                  <div className="mono" style={{ fontSize: 12, color: s.trend < 0 ? 'var(--alarm)' : 'var(--fresh)' }}>
                    {s.trend < 0 ? '▼' : '▲'} {Math.abs(s.trend)}
                  </div>
                </span>
              </motion.button>
            ))}
          </AnimatePresence>
          {!list.length && <div className="empty" style={{ margin: 20 }}>Hech narsa topilmadi</div>}
        </div>
      </aside>

      <div className="mapview__map">
        <MapContainer center={CITY_CENTER} zoom={14} scrollWheelZoom zoomControl={false}>
          <TileLayer url={TILE} attribution={ATTR} />
          <FlyTo target={fly} />
          {me && <Marker position={me} icon={meIcon} />}
          {stores.map((s) => (
            <Marker
              key={s.id}
              position={[s.lat, s.lng]}
              icon={pinIcon(s, active === s.id)}
              eventHandlers={{ click: () => setActive(s.id) }}
            >
              <Popup>
                <div className="popup">
                  <h4>{s.name}</h4>
                  <div className="muted" style={{ fontSize: 13 }}>{s.address}</div>
                  <div style={{ marginTop: 8, fontSize: 14 }}>
                    Ishonch: <b>{s.trust}/100</b> · {gradeLabel[gradeOf(s.trust)]}
                    <br />Tasdiqlangan shikoyat: <b>{s.reportsVerified}</b>
                  </div>
                  <Link to={`/store/${s.id}`}>Batafsil →</Link>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
        <button className="btn btn--ink locate" onClick={locate} disabled={locating}>
          <motion.span animate={locating ? { rotate: 360 } : { rotate: 0 }} transition={locating ? { repeat: Infinity, duration: 1, ease: 'linear' } : {}} style={{ display: 'inline-flex' }}>
            {Icon.locate}
          </motion.span>
          {locating ? 'Aniqlanmoqda…' : 'Mening joylashuvim'}
        </button>
      </div>
    </motion.main>
  );
}
