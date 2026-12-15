import { AnimatePresence, motion } from 'framer-motion';
import { useMemo, useRef, useState } from 'react';
import { canReport, db, useDB, type Report, type Store } from '../api';
import { shrinkImage } from '../lib/image';
import { TASHKENT } from '../lib/map';
import { fmtDate, fmtKm, haversineKm, kindLabel } from '../lib/util';
import { Grade, Icon } from './bits';

export const CATEGORIES = ['Sut mahsulotlari', "Go'sht mahsulotlari", 'Bolalar ovqati', 'Non', 'Shirinliklar', 'Ichimliklar', 'Konservalar', 'Souslar', 'Tuxum', 'Boshqa'];

export interface WizardData {
  storeId: string;
  product: string;
  category: string;
  expiredOn: string;
  note: string;
  author: string;
}

type Props = {
  /** tg — Telegram Web App: rasm qadami yo'q (rasmlar chatda yuboriladi) */
  mode?: 'web' | 'tg';
  initialStore?: string;
  onDone?: (d: WizardData, r?: Report) => void;
};

const todayIso = () => new Date().toISOString().slice(0, 10);

export default function ReportWizard({ mode = 'web', initialStore, onDone }: Props) {
  const { stores } = useDB();
  const steps = mode === 'web' ? ["Do'kon", 'Rasmlar', "Ma'lumot", 'Tasdiqlash'] : ["Do'kon", "Ma'lumot", 'Tasdiqlash'];
  const [step, setStep] = useState(initialStore ? 1 : 0);
  const [dir, setDir] = useState(1);
  const [me, setMe] = useState<[number, number] | null>(null);
  const [q, setQ] = useState('');
  const [d, setD] = useState<WizardData>({ storeId: initialStore ?? '', product: '', category: CATEGORIES[0], expiredOn: '', note: '', author: '' });
  const [photos, setPhotos] = useState<(string | null)[]>([null, null]);
  const [err, setErr] = useState('');
  const [done, setDone] = useState<Report | null | 'tg'>(null);
  const honeypot = useRef<HTMLInputElement>(null);
  const startedAt = useRef(Date.now());

  const store = stores.find((s) => s.id === d.storeId);
  const list = useMemo(
    () =>
      stores
        .map((s) => ({ s, km: haversineKm(me ?? TASHKENT, [s.lat, s.lng]) }))
        .filter(({ s }) => (s.name + s.district + s.address).toLowerCase().includes(q.toLowerCase()))
        .sort((a, b) => a.km - b.km),
    [stores, me, q],
  );

  const name = steps[step];
  const go = (n: number) => {
    setErr('');
    setDir(n > step ? 1 : -1);
    setStep(n);
  };

  const validate = (): string => {
    if (name === "Do'kon" && !d.storeId) return "Do'konni tanlang";
    if (name === 'Rasmlar' && photos.some((p) => !p)) return 'Ikkala rasm ham kerak: mahsulot va yaroqlilik muddati';
    if (name === "Ma'lumot") {
      if (d.product.trim().length < 2) return 'Mahsulot nomini yozing';
      if (!d.expiredOn) return 'Yaroqlilik muddatini kiriting';
      if (d.expiredOn >= todayIso()) return "Bu sana hali o'tmagan — shikoyat faqat muddati o'tgan mahsulot uchun";
    }
    return '';
  };

  const next = () => {
    const e = validate();
    if (e) return setErr(e);
    go(step + 1);
  };

  const submit = () => {
    // antispam: honeypot + juda tez to'ldirish + kunlik limit
    if (honeypot.current?.value) return setErr('Xatolik');
    if (Date.now() - startedAt.current < 4000) return setErr("Juda tez! Ma'lumotlarni tekshirib chiqing.");
    const chk = canReport(db.reportLog(), d.storeId);
    if (!chk.ok) return setErr(chk.reason);
    db.logReport(d.storeId);
    if (mode === 'tg') {
      setDone('tg');
      onDone?.(d);
      return;
    }
    const r = db.addReport({ ...d, author: d.author.trim() || 'Anonim', source: 'web', photos: photos as string[] });
    setDone(r);
    onDone?.(d, r);
  };

  const pick = async (k: number, f?: File) => {
    if (!f) return;
    try {
      const url = await shrinkImage(f);
      setPhotos((p) => p.map((x, i) => (i === k ? url : x)));
      setErr('');
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const locate = () =>
    navigator.geolocation?.getCurrentPosition((p) => setMe([p.coords.latitude, p.coords.longitude]), () => setErr("Joylashuvni aniqlab bo'lmadi"));

  if (done)
    return (
      <motion.div className="wz-done card" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
        <motion.div
          className="stamp"
          style={{ position: 'relative', display: 'inline-block', fontSize: 34 }}
          initial={{ scale: 3, rotate: -30, opacity: 0 }}
          animate={{ scale: 1, rotate: -8, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 380, damping: 14, delay: 0.2 }}
        >
          Qabul<br />qilindi
          <small>{done === 'tg' ? 'RASMLARNI CHATGA YUBORING' : `#${done.id.toUpperCase()}`}</small>
        </motion.div>
        <h3 style={{ marginTop: 28 }}>Rahmat! Xabaringiz moderatorga yuborildi.</h3>
        <p className="muted">
          {done === 'tg'
            ? "Bot endi sizdan 2 ta rasm so'raydi: mahsulot va muddat yozilgan joy."
            : "Tasdiqlangach do'konning ishonch balli qayta hisoblanadi. Holatni shikoyatlar lentasida kuzatishingiz mumkin."}
        </p>
      </motion.div>
    );

  return (
    <div className={`wz ${mode === 'tg' ? 'wz--tg' : ''}`}>
      <ol className="wz-steps">
        {steps.map((s, i) => (
          <li key={s} data-state={i < step ? 'done' : i === step ? 'now' : 'next'}>
            <button type="button" onClick={() => i < step && go(i)} disabled={i >= step}>
              <span className="wz-steps__n">{i < step ? '✓' : i + 1}</span>
              <span className="wz-steps__l">{s}</span>
            </button>
          </li>
        ))}
        <motion.i className="wz-steps__bar" animate={{ scaleX: step / (steps.length - 1) }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} />
      </ol>

      <div className="wz-body card">
        <AnimatePresence mode="wait" custom={dir}>
          <motion.div
            key={name}
            custom={dir}
            initial={{ opacity: 0, x: 40 * dir }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -40 * dir }}
            transition={{ duration: 0.28 }}
          >
            {name === "Do'kon" && (
              <>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
                  <input className="search" placeholder="Do'kon nomi yoki manzil…" value={q} onChange={(e) => setQ(e.target.value)} />
                  <button type="button" className="btn btn--sm" onClick={locate}>{Icon.locate} Yaqinimdagilar</button>
                </div>
                <div className="wz-stores">
                  {list.map(({ s, km }) => (
                    <StoreOption key={s.id} s={s} km={km} active={d.storeId === s.id} onClick={() => setD({ ...d, storeId: s.id })} />
                  ))}
                </div>
              </>
            )}

            {name === 'Rasmlar' && (
              <div className="wz-photos">
                {['Mahsulotning o\'zi', 'Yaroqlilik muddati yozilgan joy'].map((label, k) => (
                  <label key={k} className="drop" data-filled={!!photos[k]}>
                    <input type="file" accept="image/*" capture="environment" onChange={(e) => pick(k, e.target.files?.[0])} />
                    {photos[k] ? (
                      <motion.img src={photos[k]!} alt={label} initial={{ scale: 1.1, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} />
                    ) : (
                      <span className="drop__hint">
                        {Icon.camera}
                        <b>{label}</b>
                        <small>Bosing yoki rasmni tashlang</small>
                      </span>
                    )}
                    <span className="drop__n">{k + 1}</span>
                  </label>
                ))}
              </div>
            )}

            {name === "Ma'lumot" && (
              <div className="form">
                <label>
                  <span>Mahsulot nomi *</span>
                  <input value={d.product} onChange={(e) => setD({ ...d, product: e.target.value })} placeholder="Masalan: Qatiq 1L" maxLength={80} />
                </label>
                <div className="form__row">
                  <label>
                    <span>Kategoriya</span>
                    <select value={d.category} onChange={(e) => setD({ ...d, category: e.target.value })}>
                      {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                    </select>
                  </label>
                  <label>
                    <span>Yaroqlilik muddati *</span>
                    <input type="date" max={todayIso()} value={d.expiredOn} onChange={(e) => setD({ ...d, expiredOn: e.target.value })} />
                  </label>
                </div>
                <label>
                  <span>Izoh</span>
                  <textarea rows={3} value={d.note} onChange={(e) => setD({ ...d, note: e.target.value })} placeholder="Qayerda turgan edi, nechta dona…" maxLength={300} />
                </label>
                {mode === 'web' && (
                  <label>
                    <span>Ismingiz (ixtiyoriy)</span>
                    <input value={d.author} onChange={(e) => setD({ ...d, author: e.target.value })} placeholder="Anonim" maxLength={40} />
                  </label>
                )}
                <input ref={honeypot} className="hp" tabIndex={-1} autoComplete="off" aria-hidden name="website" />
              </div>
            )}

            {name === 'Tasdiqlash' && store && (
              <div className="receipt">
                <div className="receipt__head mono">SHIKOYAT · {fmtDate(new Date().toISOString())}</div>
                <Row k="Do'kon" v={store.name} />
                <Row k="Manzil" v={store.address} />
                <Row k="Mahsulot" v={d.product} />
                <Row k="Kategoriya" v={d.category} />
                <Row k="Yaroqli edi" v={d.expiredOn ? fmtDate(d.expiredOn) : '—'} accent />
                {d.note && <Row k="Izoh" v={d.note} />}
                {mode === 'web' && (
                  <div className="receipt__photos">
                    {photos.map((p, i) => p && <img key={i} src={p} alt="" />)}
                  </div>
                )}
                <div className="receipt__foot mono">* yolg'on xabar uchun hisob bloklanadi</div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        <AnimatePresence>
          {err && (
            <motion.div className="wz-err" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0, x: [0, -6, 6, -3, 0] }} exit={{ opacity: 0 }}>
              {err}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="wz-nav">
          {step > 0 ? <button type="button" className="btn btn--sm" onClick={() => go(step - 1)}>← Orqaga</button> : <span />}
          {name === 'Tasdiqlash' ? (
            <button type="button" className="btn btn--alarm" onClick={submit}>{Icon.send} Yuborish</button>
          ) : (
            <button type="button" className="btn btn--ink" onClick={next}>Davom etish {Icon.arrow}</button>
          )}
        </div>
      </div>
    </div>
  );
}

function StoreOption({ s, km, active, onClick }: { s: Store; km: number; active: boolean; onClick: () => void }) {
  return (
    <button type="button" className="srow" aria-current={active} onClick={onClick}>
      <Grade score={s.trust} size="sm" />
      <span>
        <div className="srow__name">{s.name}</div>
        <div className="srow__sub">{kindLabel[s.kind]} · {s.address}</div>
      </span>
      <span className="srow__km">{fmtKm(km)}</span>
    </button>
  );
}

const Row = ({ k, v, accent }: { k: string; v: string; accent?: boolean }) => (
  <div className="receipt__row">
    <span>{k}</span>
    <i />
    <b style={accent ? { color: 'var(--alarm)' } : undefined}>{v}</b>
  </div>
);
