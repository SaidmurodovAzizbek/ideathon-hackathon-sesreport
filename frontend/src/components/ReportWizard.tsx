import { AnimatePresence, motion } from 'framer-motion';
import { useRef, useState } from 'react';
import { canReport, db, useDB } from '../api';
import type { NewStore } from '../api/db';
import { ALLOW_SKIP_PHOTOS } from '../lib/config';
import { submitToBot, type TgWebApp } from '../lib/telegram';
import { fmtDate, localIso, overdueDays } from '../lib/util';
import { Icon } from './bits';
import CameraCapture, { type Shot } from './CameraCapture';
import LocationPicker, { useLiveLocation } from './LocationPicker';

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
  mode?: 'web' | 'tg';
  tg?: TgWebApp | null;
  initialStore?: string;
  onDone?: (d: WizardData, id: string) => void;
};

const STEPS = ['Joy', 'Kamera', 'Mahsulot', 'Tasdiqlash'] as const;
const PHOTO_SLOTS = [
  { label: "Mahsulotning o'zi", hint: "Mahsulot to'liq kadrga tushsin" },
  { label: 'Yaroqlilik muddati', hint: 'Sana yozilgan joyni yaqindan, aniq oling' },
];


export default function ReportWizard({ mode = 'web', tg, initialStore, onDone }: Props) {
  const { stores } = useDB();
  const geo = useLiveLocation();
  const [step, setStep] = useState(initialStore ? 1 : 0);
  const [dir, setDir] = useState(1);
  const [d, setD] = useState<WizardData>({ storeId: initialStore ?? '', product: '', category: CATEGORIES[0], expiredOn: '', note: '', author: '' });
  const [newStore, setNewStore] = useState<NewStore | null>(null);
  const [shots, setShots] = useState<(Shot | null)[]>([null, null]);
  const [videoShot, setVideoShot] = useState<Shot | null>(null);
  const [cam, setCam] = useState<number | 'video' | null>(null);
  const [skipPhotos, setSkipPhotos] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ id: string; viaBot: boolean } | null>(null);
  const honeypot = useRef<HTMLInputElement>(null);
  const startedAt = useRef(Date.now());

  const store = stores.find((s) => s.id === d.storeId);
  const storeName = newStore ? newStore.name : store?.name;
  const name = STEPS[step];
  const overdue = d.expiredOn ? overdueDays(d.expiredOn) : null;

  const go = (n: number) => {
    setErr('');
    setDir(n > step ? 1 : -1);
    setStep(n);
  };

  const validate = (): string => {
    if (name === 'Joy') {
      if (newStore) {
        if (newStore.name.trim().length < 2) return "Yangi do'kon nomini yozing";
      } else if (!d.storeId) return "Do'konni tanlang yoki yangisini qo'shing";
    }
    if (name === 'Kamera' && !skipPhotos) {
      if (shots.some((p) => !p)) return 'Ikkala rasm ham kerak: mahsulot va yaroqlilik muddati';
      if (!videoShot) return 'Jonli video ham oling (galereyadan yuklab bo\'lmaydi)';
    }
    if (name === 'Mahsulot') {
      if (d.product.trim().length < 2) return 'Mahsulot nomini yozing';
      if (!d.expiredOn) return 'Yaroqlilik muddatini kiriting';
      if (overdue !== null && overdue <= 0) return "Bu sana hali o'tmagan — shikoyat faqat muddati o'tgan mahsulot uchun";
      if (overdue !== null && overdue > 3 * 365) return "Sana juda eski ko'rinadi — tekshiring";
    }
    return '';
  };

  const next = () => {
    const e = validate();
    if (e) return setErr(e);
    go(step + 1);
  };

  const submit = async () => {
    // anti-spam: honeypot, minimum fill time, daily limit
    if (honeypot.current?.value) return setErr('Xatolik');
    if (Date.now() - startedAt.current < 4000) return setErr("Juda tez! Ma'lumotlarni tekshirib chiqing.");
    const key = newStore ? `new:${newStore.name.toLowerCase()}` : d.storeId;
    const chk = canReport(db.reportLog(), key);
    if (!chk.ok) return setErr(chk.reason);
    const photos = skipPhotos ? [] : shots.map((s) => s!.dataUrl);
    const video = skipPhotos ? undefined : videoShot?.dataUrl;
    const here = geo.pos ? { lat: geo.pos[0], lng: geo.pos[1] } : {};
    setBusy(true);
    setErr('');
    try {
      if (mode === 'tg' && tg?.initData) {
        const r = await submitToBot(
          tg,
          {
            ...(newStore ? { newStore } : { storeId: d.storeId }),
            product: d.product.trim(),
            category: d.category,
            expiredOn: d.expiredOn,
            note: d.note.trim(),
            ...here,
            photosTakenAt: skipPhotos ? [] : shots.map((s) => s!.takenAt),
            ...(videoShot && !skipPhotos ? { videoTakenAt: videoShot.takenAt } : {}),
          },
          photos,
          video,
        );
        db.logReport(key);
        setDone({ id: String(r.id), viaBot: true });
        onDone?.(d, String(r.id));
        return;
      }
      const storeId = newStore ? db.addStore(newStore) : d.storeId;
      const r = db.addReport({
        ...d,
        storeId,
        product: d.product.trim(),
        author: d.author.trim() || 'Anonim',
        source: mode === 'tg' ? 'telegram' : 'web',
        photos: photos.length ? photos : undefined,
        video,
        ...here,
      });
      db.logReport(key);
      setDone({ id: r.id, viaBot: false });
      onDone?.(d, r.id);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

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
          <small>#{done.id.toUpperCase()}</small>
        </motion.div>
        <h3 style={{ marginTop: 28 }}>Rahmat! Xabaringiz moderatorga yuborildi.</h3>
        <p className="muted">
          {done.viaBot
            ? 'Tasdiq va rasmlar bot chatiga yuborildi. Natija haqida bot xabar beradi.'
            : "Tasdiqlangach do'konning ishonch balli qayta hisoblanadi. Holatni shikoyatlar lentasida kuzatishingiz mumkin."}
        </p>
        {done.viaBot && tg && <button className="btn btn--ink" onClick={() => tg.close()}>Botga qaytish</button>}
      </motion.div>
    );

  return (
    <div className="wz">
      <ol className="wz-steps">
        {STEPS.map((s, i) => (
          <li key={s} data-state={i < step ? 'done' : i === step ? 'now' : 'next'}>
            <button type="button" onClick={() => i < step && go(i)} disabled={i >= step}>
              <span className="wz-steps__n">{i < step ? '✓' : i + 1}</span>
              <span className="wz-steps__l">{s}</span>
            </button>
          </li>
        ))}
        <motion.i className="wz-steps__bar" animate={{ scaleX: step / (STEPS.length - 1) }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} />
      </ol>

      <div className="wz-body card">
        <AnimatePresence mode="wait" custom={dir}>
          <motion.div key={name} initial={{ opacity: 0, x: 40 * dir }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 * dir }} transition={{ duration: 0.28 }}>
            {name === 'Joy' && (
              <LocationPicker
                geo={geo}
                stores={stores}
                storeId={d.storeId}
                newStore={newStore}
                onStore={(id) => {
                  setNewStore(null);
                  setD({ ...d, storeId: id });
                }}
                onNewStore={setNewStore}
              />
            )}

            {name === 'Kamera' && (
              <>
                <p className="muted" style={{ margin: '0 0 14px', fontSize: 15 }}>
                  📷 Faqat <b>jonli kamera</b> orqali (2 ta rasm + 1 ta qisqa jonli video) — vaqt va joy avtomatik shtamplanadi. Galereyadan yuklash taqiqlangan.
                </p>
                <div className="wz-photos">
                  {PHOTO_SLOTS.map((slot, k) => (
                    <button key={k} type="button" className="drop" data-filled={!!shots[k]} onClick={() => setCam(k)}>
                      {shots[k] ? (
                        <>
                          <motion.img src={shots[k]!.dataUrl} alt={slot.label} initial={{ scale: 1.1, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} />
                          <span className="drop__retake">↻ Qayta olish</span>
                        </>
                      ) : (
                        <span className="drop__hint">
                          {Icon.camera}
                          <b>{slot.label}</b>
                          <small>Jonli rasm olish</small>
                        </span>
                      )}
                      <span className="drop__n">{k + 1}</span>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="drop wz-video-slot"
                  data-filled={!!videoShot}
                  onClick={() => setCam('video')}
                  style={{ marginTop: 14, width: '100%', aspectRatio: '16/9' }}
                >
                  {videoShot ? (
                    <>
                      <video src={videoShot.dataUrl} muted playsInline controls style={{ width: '100%', height: '100%', objectFit: 'cover' }} onClick={(e) => e.stopPropagation()} />
                      <span className="drop__retake">↻ Videoni qayta olish ({videoShot.durationSec ?? '—'} s)</span>
                    </>
                  ) : (
                    <span className="drop__hint">
                      <span style={{ fontSize: 28 }}>🎥</span>
                      <b>Jonli video dalil (max 15 soniya)</b>
                      <small>Videokamerani ochish — galereyadan qabul qilinmaydi</small>
                    </span>
                  )}
                  <span className="drop__n">3</span>
                </button>
                {ALLOW_SKIP_PHOTOS && (
                  <button
                    type="button"
                    className="skip-photos"
                    onClick={() => {
                      setSkipPhotos(true);
                      go(step + 1);
                    }}
                  >
                    ⏭ Rasm va videosiz davom etish <span className="mono">TEST REJIMI</span>
                  </button>
                )}
              </>
            )}

            {name === 'Mahsulot' && (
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
                    <span>Yaroqlilik muddati (qadoqdagi sana) *</span>
                    <input type="date" max={localIso()} value={d.expiredOn} onChange={(e) => setD({ ...d, expiredOn: e.target.value })} />
                  </label>
                </div>
                <Overdue days={overdue} expiredOn={d.expiredOn} />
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

            {name === 'Tasdiqlash' && (
              <div className="receipt">
                <div className="receipt__head mono">SHIKOYAT · {new Date().toLocaleString('ru-RU').slice(0, 17)}</div>
                <Row k="Do'kon" v={(storeName ?? '—') + (newStore ? ' (yangi)' : '')} />
                <Row k="Manzil" v={newStore ? newStore.address || `${newStore.lat.toFixed(5)}, ${newStore.lng.toFixed(5)}` : store?.address ?? '—'} />
                <Row k="Mahsulot" v={d.product} />
                <Row k="Kategoriya" v={d.category} />
                <Row k="Yaroqli edi" v={d.expiredOn ? fmtDate(d.expiredOn) : '—'} />
                <Row k="Muddati o'tgan" v={`${overdue} kun`} accent />
                <Row k="Yuborish vaqti" v="hozir (avtomatik)" />
                <Row k="Sizning joyingiz" v={geo.pos ? `${geo.pos[0].toFixed(4)}, ${geo.pos[1].toFixed(4)}` : "aniqlanmadi"} />
                {d.note && <Row k="Izoh" v={d.note} />}
                {skipPhotos ? (
                  <Row k="Rasm va video" v="o'tkazib yuborildi (test)" />
                ) : (
                  <div className="receipt__photos">
                    {shots.map((p, i) => p && <img key={i} src={p.dataUrl} alt="" />)}
                    {videoShot && (
                      <video
                        src={videoShot.dataUrl}
                        controls
                        playsInline
                        style={{ width: 120, height: 96, objectFit: 'cover', border: 'var(--bw) solid var(--ink)', borderRadius: 8 }}
                      />
                    )}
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
          {step > 0 ? <button type="button" className="btn btn--sm" onClick={() => go(step - 1)} disabled={busy}>← Orqaga</button> : <span />}
          {name === 'Tasdiqlash' ? (
            <button type="button" className="btn btn--alarm" onClick={submit} disabled={busy}>
              {busy ? 'Yuborilmoqda…' : <>{Icon.send} Yuborish</>}
            </button>
          ) : (
            <button type="button" className="btn btn--ink" onClick={next}>Davom etish {Icon.arrow}</button>
          )}
        </div>
      </div>

      <AnimatePresence>
        {cam !== null && (
          <CameraCapture
            mode={cam === 'video' ? 'video' : 'photo'}
            maxDurationSec={15}
            label={cam === 'video' ? 'Jonli video dalil' : PHOTO_SLOTS[cam].label}
            hint={
              cam === 'video'
                ? 'Mahsulot va yaroqlilik sanasini bir kadrda video qiling (max 15 s)'
                : PHOTO_SLOTS[cam].hint
            }
            coords={geo.pos}
            onClose={() => setCam(null)}
            onCapture={(s) => {
              setSkipPhotos(false);
              setErr('');
              if (cam === 'video') {
                setVideoShot(s);
                setCam(null);
              } else {
                setShots((p) => p.map((x, i) => (i === cam ? s : x)));
                setCam(cam === 0 && !shots[1] ? 1 : !videoShot ? 'video' : null);
              }
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function Overdue({ days, expiredOn }: { days: number | null; expiredOn: string }) {
  if (days === null) return <div className="overdue-box overdue-box--empty mono">Sanani kiriting — necha kun o'tgani avtomatik hisoblanadi</div>;
  const bad = days > 0;
  return (
    <motion.div key={expiredOn} className={`overdue-box ${bad ? '' : 'overdue-box--ok'}`} initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
      <motion.b className="display" initial={{ y: 10 }} animate={{ y: 0 }}>{bad ? days : 0}</motion.b>
      <span>
        {bad ? (
          <>kun oldin muddati tugagan<br /><small className="mono">bugun {fmtDate(new Date().toISOString())} · yuborilgan vaqt bo'yicha avtomatik</small></>
        ) : (
          <>bu mahsulot hali yaroqli<br /><small className="mono">muddati o'tmagan mahsulot uchun shikoyat qabul qilinmaydi</small></>
        )}
      </span>
    </motion.div>
  );
}

const Row = ({ k, v, accent }: { k: string; v: string; accent?: boolean }) => (
  <div className="receipt__row">
    <span>{k}</span>
    <i />
    <b style={accent ? { color: 'var(--alarm)' } : undefined}>{v}</b>
  </div>
);
