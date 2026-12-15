import { AnimatePresence, motion } from 'framer-motion';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Circle, MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import type { Store } from '../api';
import type { NewStore } from '../api/db';
import { ATTR, CITY_CENTER, meIcon, pinIcon, TILE } from '../lib/map';
import { fmtKm, haversineKm, kindLabel } from '../lib/util';
import { Grade } from './bits';

export type GeoState = { pos: [number, number] | null; acc: number | null; status: 'waiting' | 'live' | 'denied' | 'unsupported' };

/** Jonli lokatsiya: watchPosition — foydalanuvchi yurganda ham yangilanib turadi */
export function useLiveLocation(): GeoState {
  const [g, setG] = useState<GeoState>({ pos: null, acc: null, status: 'waiting' });
  useEffect(() => {
    if (!navigator.geolocation) {
      setG((s) => ({ ...s, status: 'unsupported' }));
      return;
    }
    const id = navigator.geolocation.watchPosition(
      (p) => setG({ pos: [p.coords.latitude, p.coords.longitude], acc: p.coords.accuracy, status: 'live' }),
      () => setG((s) => ({ ...s, status: s.pos ? 'live' : 'denied' })),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, []);
  return g;
}

const newPin = L.divIcon({
  className: '',
  iconSize: [44, 52],
  iconAnchor: [22, 50],
  html: '<div class="pin pin--new"><div class="pin__b" style="background:var(--sky)"><span>+</span></div></div>',
});

function Follow({ to, enabled }: { to: [number, number] | null; enabled: boolean }) {
  const map = useMap();
  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 250); // animatsiyali konteynerda o'lcham to'g'rilansin
    return () => clearTimeout(t);
  }, [map]);
  useEffect(() => {
    if (to && enabled) map.flyTo(to, Math.max(map.getZoom(), 16), { duration: 0.8 });
  }, [to, enabled, map]);
  return null;
}

function ClickToPlace({ onPick }: { onPick: (p: [number, number]) => void }) {
  useMapEvents({ click: (e) => onPick([e.latlng.lat, e.latlng.lng]) });
  return null;
}

type Props = {
  geo: GeoState;
  stores: Store[];
  storeId: string;
  newStore: NewStore | null;
  onStore: (id: string) => void;
  onNewStore: (s: NewStore | null) => void;
};

export default function LocationPicker({ geo, stores, storeId, newStore, onStore, onNewStore }: Props) {
  const [q, setQ] = useState('');
  const [follow, setFollow] = useState(true);
  const placedByUser = useRef(false);
  const origin = geo.pos ?? CITY_CENTER;

  const list = useMemo(
    () =>
      stores
        .map((s) => ({ s, km: haversineKm(origin, [s.lat, s.lng]) }))
        .filter(({ s }) => (s.name + s.district + s.address).toLowerCase().includes(q.toLowerCase()))
        .sort((a, b) => a.km - b.km),
    [stores, origin, q],
  );

  // yangi do'kon pini foydalanuvchi qo'lda surmaguncha jonli lokatsiyaga ergashadi
  useEffect(() => {
    if (newStore && geo.pos && !placedByUser.current) onNewStore({ ...newStore, lat: geo.pos[0], lng: geo.pos[1] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo.pos?.[0], geo.pos?.[1], !!newStore]);

  const startNew = () => {
    placedByUser.current = false;
    onStore('');
    onNewStore({ name: q.trim(), address: '', lat: origin[0], lng: origin[1], kind: 'minimarket' });
  };
  const place = (p: [number, number]) => {
    if (!newStore) return;
    placedByUser.current = true;
    onNewStore({ ...newStore, lat: p[0], lng: p[1] });
  };

  return (
    <div className="lp">
      <div className={`lp__status lp__status--${geo.status}`}>
        <span className="lp__dot" />
        {geo.status === 'live' && <>Jonli lokatsiya: <b className="mono">{geo.pos![0].toFixed(5)}, {geo.pos![1].toFixed(5)}</b> <span className="mono muted">±{Math.round(geo.acc ?? 0)} m</span></>}
        {geo.status === 'waiting' && 'Joylashuvingiz aniqlanmoqda… (ruxsat bering)'}
        {geo.status === 'denied' && "Lokatsiyaga ruxsat berilmadi — do'konni ro'yxatdan tanlang yoki xaritada belgilang"}
        {geo.status === 'unsupported' && "Qurilma lokatsiyani qo'llab-quvvatlamaydi"}
      </div>

      <div className="lp__map">
        <MapContainer center={origin} zoom={15} zoomControl={false} attributionControl={false}>
          <TileLayer url={TILE} attribution={ATTR} />
          <Follow to={newStore ? [newStore.lat, newStore.lng] : geo.pos} enabled={follow} />
          {newStore && <ClickToPlace onPick={place} />}
          {geo.pos && (
            <>
              <Circle center={geo.pos} radius={Math.min(geo.acc ?? 30, 300)} pathOptions={{ color: '#7fb4e8', weight: 1, fillOpacity: 0.15 }} />
              <Marker position={geo.pos} icon={meIcon} />
            </>
          )}
          {!newStore &&
            stores.map((s) => (
              <Marker key={s.id} position={[s.lat, s.lng]} icon={pinIcon(s, s.id === storeId)} eventHandlers={{ click: () => onStore(s.id) }} />
            ))}
          {newStore && (
            <Marker
              position={[newStore.lat, newStore.lng]}
              icon={newPin}
              draggable
              eventHandlers={{ dragend: (e) => { const ll = (e.target as L.Marker).getLatLng(); place([ll.lat, ll.lng]); } }}
            />
          )}
        </MapContainer>
        <button type="button" className="btn btn--sm lp__follow" aria-pressed={follow} onClick={() => setFollow((f) => !f)}>
          {follow ? '◉ Kuzatilmoqda' : '○ Kuzatish'}
        </button>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {newStore ? (
          <motion.div key="new" className="form lp__new" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div className="mono" style={{ fontSize: 12 }}>
              ➕ YANGI DO'KON · pin {placedByUser.current ? 'qo\'lda belgilandi' : 'jonli lokatsiyangizda'} — kerak bo'lsa xaritada bosing yoki pinni suring
            </div>
            <label><span>Do'kon nomi *</span><input autoFocus value={newStore.name} onChange={(e) => onNewStore({ ...newStore, name: e.target.value })} placeholder="Masalan: Hamid aka do'koni" maxLength={60} /></label>
            <div className="form__row">
              <label><span>Turi</span>
                <select value={newStore.kind} onChange={(e) => onNewStore({ ...newStore, kind: e.target.value as NewStore['kind'] })}>
                  {Object.entries(kindLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
              <label><span>Mo'ljal / manzil</span><input value={newStore.address} onChange={(e) => onNewStore({ ...newStore, address: e.target.value })} placeholder="Ixtiyoriy" maxLength={80} /></label>
            </div>
            <button type="button" className="btn btn--sm" style={{ alignSelf: 'flex-start' }} onClick={() => onNewStore(null)}>← Ro'yxatga qaytish</button>
          </motion.div>
        ) : (
          <motion.div key="list" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <input className="search" style={{ width: '100%', margin: '12px 0' }} placeholder="Do'kon nomi yoki manzil…" value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="wz-stores">
              {list.map(({ s, km }) => (
                <button key={s.id} type="button" className="srow" aria-current={storeId === s.id} onClick={() => onStore(s.id)}>
                  <Grade score={s.trust} size="sm" />
                  <span>
                    <div className="srow__name">{s.name} {s.custom && <span className="mono" style={{ fontSize: 10, color: 'var(--ink-2)' }}>YANGI</span>}</div>
                    <div className="srow__sub">{kindLabel[s.kind]} · {s.address}</div>
                  </span>
                  <span className="srow__km">{fmtKm(km)}</span>
                </button>
              ))}
              <button type="button" className="srow lp__add" onClick={startNew}>
                <span className="lp__plus">+</span>
                <span>
                  <div className="srow__name">Do'kon ro'yxatda yo'qmi?</div>
                  <div className="srow__sub">Yangi do'konni jonli lokatsiya bilan belgilang</div>
                </span>
                <span />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
