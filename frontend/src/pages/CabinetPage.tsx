import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { db, sortByDate, useDB, type Promo, type Report } from '../api';
import { PROMO_BONUS, REPLY_BONUS } from '../api/db';
import { Page } from '../components/bits';
import { PromoCard, ReportCard, TrustGauge } from '../components/cards';
import DemoGate from '../components/DemoGate';
import { gradeLabel, gradeOf, money } from '../lib/util';

export default function CabinetPage() {
  return (
    <DemoGate
      role="owner"
      title="Do'kon egasi kabineti"
      text="Shikoyatlarga javob bering, muddati yaqin mahsulotlarni aksiyaga qo'ying va do'koningiz ishonch balini oshiring."
    >
      <Cabinet />
    </DemoGate>
  );
}

const TAGS = ['Muddati yaqin', 'Bugun pishgan', 'Mevalar', 'Shirinliklar', 'Dorixona', 'Boshqa'];
const isoDate = (addDays: number) => new Date(Date.now() + addDays * 86_400_000).toISOString().slice(0, 10);

function Cabinet() {
  const state = useDB();
  const [storeId, setStoreId] = useState(() => {
    try {
      return localStorage.getItem('sesreport-owner-store') || 's5';
    } catch {
      return 's5';
    }
  });
  const [tab, setTab] = useState<'reports' | 'promos'>('reports');
  const store = state.stores.find((s) => s.id === storeId) ?? state.stores[0];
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
            <span className="mono muted" style={{ fontSize: 13 }}>DO'KON EGASI KABINETI</span>
            <label className="owner-pick">
              <select value={store.id} onChange={(e) => choose(e.target.value)} aria-label="Do'konni tanlash (demo)">
                {state.stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <motion.h1 key={store.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>{store.name} ▾</motion.h1>
            </label>
            <div className="shero__meta">
              <span className="chip">{gradeOf(store.trust)} · {gradeLabel[gradeOf(store.trust)]}</span>
              <span className="chip">{store.address}</span>
              <Link className="chip" to={`/store/${store.id}`}>Ommaviy sahifa ↗</Link>
            </div>
          </div>
          <TrustGauge score={store.trust} />
        </section>

        <div className="tips">
          <motion.div className="tip" whileHover={{ rotate: -1, y: -3 }}>
            <b>+{REPLY_BONUS} ball</b> har bir shikoyatga birinchi javob uchun
            {unanswered > 0 && <span className="tip__badge">{unanswered} ta javobsiz</span>}
          </motion.div>
          <motion.div className="tip" whileHover={{ rotate: 1, y: -3 }} style={{ background: 'var(--mustard)' }}>
            <b>+{PROMO_BONUS} ball</b> muddati yaqin mahsulotni yashirmasdan aksiyaga qo'yganingiz uchun
          </motion.div>
          <motion.div className="tip" whileHover={{ rotate: -1, y: -3 }} style={{ background: 'var(--alarm-soft)' }}>
            <b>−5…15 ball</b> har bir tasdiqlangan shikoyat uchun (muddat qancha ko'p o'tgan bo'lsa — og'irroq)
          </motion.div>
        </div>

        <div className="tabs" role="tablist" style={{ marginTop: 40 }}>
          {([['reports', `Shikoyatlar (${reports.length})`], ['promos', `Aksiyalar (${promos.length})`]] as const).map(([k, label]) => (
            <button key={k} role="tab" className="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
              {tab === k && <motion.span layoutId="cabtab" className="pill" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
              {label}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div key={tab + store.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.25 }}>
            {tab === 'reports' ? (
              reports.length ? (
                <div className="reports-grid">
                  {reports.map((r, i) => (
                    <ReportCard key={r.id} r={r} i={i}>
                      <ReplyBox r={r} />
                    </ReportCard>
                  ))}
                </div>
              ) : (
                <div className="empty">Shikoyatlar yo'q — zo'r ish! 👏</div>
              )
            ) : (
              <PromoTab storeId={store.id} promos={promos} />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </Page>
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

function PromoTab({ storeId, promos }: { storeId: string; promos: Promo[] }) {
  const empty = { product: '', oldPrice: '', newPrice: '', bestBefore: isoDate(2), hours: '12', qty: '10', tag: TAGS[0] };
  const [f, setF] = useState(empty);
  const [err, setErr] = useState('');
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const oldP = Number(f.oldPrice) || 0;
  const newP = Number(f.newPrice) || 0;
  const draft: Promo = {
    id: 'preview',
    storeId,
    product: f.product || 'Mahsulot nomi',
    oldPrice: oldP || 20000,
    newPrice: newP || 14000,
    bestBefore: f.bestBefore,
    endsAt: new Date(Date.now() + (Number(f.hours) || 1) * 3_600_000).toISOString(),
    qty: Number(f.qty) || 1,
    tag: f.tag,
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (f.product.trim().length < 2) return setErr('Mahsulot nomini yozing');
    if (!oldP || !newP) return setErr('Narxlarni kiriting');
    if (newP >= oldP) return setErr("Aksiya narxi eski narxdan past bo'lishi kerak");
    if (f.bestBefore < isoDate(0)) return setErr("Muddati o'tgan mahsulotni sotish mumkin emas!");
    const { id: _omit, ...p } = { ...draft, product: f.product.trim() };
    void _omit;
    db.addPromo(p);
    setF(empty);
    setErr('');
  };

  return (
    <div className="promo-editor">
      <form className="card form promo-form" onSubmit={submit}>
        <h3>Yangi aksiya</h3>
        <label><span>Mahsulot *</span><input value={f.product} onChange={set('product')} placeholder="Yogurt 4×120g" maxLength={60} /></label>
        <div className="form__row">
          <label><span>Eski narx (so'm) *</span><input inputMode="numeric" value={f.oldPrice} onChange={set('oldPrice')} placeholder="28000" /></label>
          <label><span>Aksiya narxi *</span><input inputMode="numeric" value={f.newPrice} onChange={set('newPrice')} placeholder="16800" /></label>
        </div>
        <div className="form__row">
          <label><span>Yaroqli (gacha)</span><input type="date" min={isoDate(0)} value={f.bestBefore} onChange={set('bestBefore')} /></label>
          <label><span>Davomiyligi (soat)</span><input inputMode="numeric" value={f.hours} onChange={set('hours')} /></label>
        </div>
        <div className="form__row">
          <label><span>Soni (dona)</span><input inputMode="numeric" value={f.qty} onChange={set('qty')} /></label>
          <label><span>Teg</span><select value={f.tag} onChange={set('tag')}>{TAGS.map((t) => <option key={t}>{t}</option>)}</select></label>
        </div>
        {oldP > 0 && newP > 0 && newP < oldP && <div className="mono" style={{ fontSize: 13 }}>Xaridor tejaydi: <b>{money(oldP - newP)}</b></div>}
        <AnimatePresence>{err && <motion.div className="wz-err" initial={{ opacity: 0 }} animate={{ opacity: 1, x: [0, -6, 6, 0] }} exit={{ opacity: 0 }}>{err}</motion.div>}</AnimatePresence>
        <button className="btn btn--alarm" style={{ alignSelf: 'flex-start' }}>+ Aksiyani e'lon qilish</button>
      </form>
      <div>
        <div className="mono muted" style={{ fontSize: 12, marginBottom: 12 }}>OLDINDAN KO'RISH</div>
        <PromoCard key={draft.tag + draft.product.length} p={draft} />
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
    </div>
  );
}
