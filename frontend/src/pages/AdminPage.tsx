import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { db, sortByDate, useDB, type Report, type ReportStatus } from '../api';
import { penaltyFor } from '../api/db';
import { Counter, Grade, Page } from '../components/bits';
import DemoGate from '../components/DemoGate';
import { daysBetween, fmtDate, gradeOf, statusLabel, timeAgo } from '../lib/util';

const REASONS = ['Rasm aniq emas', "Sana hali o'tmagan", 'Takroriy xabar', "Boshqa do'kon", 'Soxta rasm'];

export default function AdminPage() {
  return (
    <DemoGate role="admin" title="Moderatsiya paneli" text="Shikoyatlarni tekshirish, tasdiqlash yoki rad etish. Har bir qaror do'konning ishonch baliga darhol ta'sir qiladi.">
      <Admin />
    </DemoGate>
  );
}

function Admin() {
  const state = useDB();
  const [tab, setTab] = useState<ReportStatus>('pending');
  const [flash, setFlash] = useState<{ id: string; kind: 'ok' | 'no' } | null>(null);
  const all = sortByDate(state.reports);
  const list = all.filter((r) => r.status === tab);
  const count = (s: ReportStatus) => all.filter((r) => r.status === s).length;

  const act = (r: Report, st: ReportStatus, reason?: string) => {
    setFlash({ id: r.id, kind: st === 'verified' ? 'ok' : 'no' });
    setTimeout(() => {
      db.setStatus(r.id, st, reason);
      setFlash(null);
    }, 650);
  };

  // klaviatura: A — tasdiqlash, R — rad etish (birinchi kutilayotgan)
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (tab !== 'pending' || flash || (e.target as HTMLElement).closest('input,textarea,select')) return;
      const first = list[0];
      if (!first) return;
      if (e.key.toLowerCase() === 'a') act(first, 'verified');
      if (e.key.toLowerCase() === 'r') act(first, 'rejected', REASONS[0]);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  return (
    <Page>
      <div className="wrap" style={{ paddingBottom: 96 }}>
        <header className="phead" style={{ display: 'flex', justifyContent: 'space-between', gap: 24, flexWrap: 'wrap', alignItems: 'end' }}>
          <div>
            <span className="mono muted" style={{ fontSize: 13 }}>ADMIN · MODERATSIYA</span>
            <h1 style={{ marginTop: 10 }}>Tekshiruv<br /><span style={{ color: 'var(--alarm)' }}>navbati</span></h1>
          </div>
          <button className="btn btn--sm" onClick={() => confirm("Demo ma'lumotlar boshlang'ich holatga qaytarilsinmi?") && db.reset()}>
            ↺ Demo bazani tiklash
          </button>
        </header>

        <div className="stats" style={{ marginBottom: 32 }}>
          <div className="stat"><div className="stat__n" style={{ color: 'var(--mustard)' }}><Counter to={count('pending')} duration={0.6} /></div><div className="stat__l">Kutilmoqda</div></div>
          <div className="stat"><div className="stat__n" style={{ color: 'var(--alarm)' }}><Counter to={count('verified')} duration={0.6} /></div><div className="stat__l">Tasdiqlangan</div></div>
          <div className="stat"><div className="stat__n"><Counter to={count('rejected')} duration={0.6} /></div><div className="stat__l">Rad etilgan</div></div>
          <div className="stat"><div className="stat__n" style={{ color: 'var(--fresh)' }}><Counter to={state.reports.filter((r) => r.reply).length} duration={0.6} /></div><div className="stat__l">Do'kon javob bergan</div></div>
        </div>

        <div className="filters">
          {(['pending', 'verified', 'rejected'] as ReportStatus[]).map((s) => (
            <button key={s} className="chip" aria-pressed={tab === s} onClick={() => setTab(s)}>
              {statusLabel[s]} <span className="mono" style={{ fontSize: 12, opacity: 0.7 }}>{count(s)}</span>
            </button>
          ))}
          {tab === 'pending' && <span className="mono muted" style={{ fontSize: 12, marginLeft: 'auto' }}>Tezkor tugmalar: <kbd>A</kbd> tasdiqlash · <kbd>R</kbd> rad etish</span>}
        </div>

        <div className="modlist">
          <AnimatePresence initial={false}>
            {list.map((r) => (
              <ModCard key={r.id} r={r} flash={flash?.id === r.id ? flash.kind : undefined} onAct={act} />
            ))}
          </AnimatePresence>
          {!list.length && (
            <motion.div className="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              {tab === 'pending' ? "Navbat bo'sh — barcha shikoyatlar ko'rib chiqildi 🎉" : "Hozircha yo'q"}
            </motion.div>
          )}
        </div>
      </div>
    </Page>
  );
}

function ModCard({ r, flash, onAct }: { r: Report; flash?: 'ok' | 'no'; onAct: (r: Report, s: ReportStatus, reason?: string) => void }) {
  const store = useDB().stores.find((s) => s.id === r.storeId);
  const [rejecting, setRejecting] = useState(false);
  const overdue = daysBetween(r.expiredOn, r.reportedAt);
  const pen = penaltyFor(overdue);
  const after = Math.max(0, (store?.trust ?? 0) - pen);

  return (
    <motion.article
      layout
      className="card modcard"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: flash === 'no' ? -120 : 120, rotate: flash === 'no' ? -4 : 4, transition: { duration: 0.35 } }}
    >
      <div className="modcard__photos">
        {r.photos?.length ? (
          r.photos.map((p, i) => <img key={i} src={p} alt={i ? 'Muddat' : 'Mahsulot'} />)
        ) : (
          <>
            <div className="modcard__ph" style={{ background: r.photoTone }}><span>{r.product}</span></div>
            <div className="modcard__ph" style={{ background: r.photoTone }}><span className="mono">{fmtDate(r.expiredOn)}</span></div>
          </>
        )}
      </div>
      <div className="modcard__body">
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'start' }}>
          <div>
            <h3>{r.product}</h3>
            <div className="mono muted" style={{ fontSize: 12, marginTop: 6 }}>
              #{r.id.toUpperCase()} · {r.category} · {r.source === 'telegram' ? 'Telegram' : 'Web'} · {r.author} · {timeAgo(r.reportedAt)}
            </div>
          </div>
          <span className={`status status--${r.status}`}>{statusLabel[r.status]}</span>
        </div>
        <div className="overdue" style={{ marginTop: 10 }}>Yaroqli edi: {fmtDate(r.expiredOn)} · {overdue} kun o'tgan</div>
        {r.note && <p style={{ margin: '8px 0 0' }}>“{r.note}”</p>}
        {r.rejectReason && <p className="mono muted" style={{ fontSize: 12, margin: '8px 0 0' }}>Rad sababi: {r.rejectReason}</p>}
        {store && (
          <Link to={`/store/${store.id}`} className="modcard__store">
            <Grade score={store.trust} size="sm" />
            <span><b>{store.name}</b><br /><span className="muted" style={{ fontSize: 13 }}>{store.address}</span></span>
            {r.status === 'pending' && (
              <span className="mono modcard__impact" title="Tasdiqlansa ishonch balli">
                {store.trust} → <b style={{ color: 'var(--alarm)' }}>{after}</b>
                {gradeOf(after) !== gradeOf(store.trust) && <> ({gradeOf(store.trust)}→{gradeOf(after)})</>}
              </span>
            )}
          </Link>
        )}

        {r.status === 'pending' ? (
          <div className="modcard__actions">
            <AnimatePresence mode="wait" initial={false}>
              {rejecting ? (
                <motion.div key="r" className="reasons" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  {REASONS.map((x) => (
                    <button key={x} className="chip" onClick={() => onAct(r, 'rejected', x)}>{x}</button>
                  ))}
                  <button className="chip" onClick={() => setRejecting(false)} style={{ borderStyle: 'dashed' }}>Bekor</button>
                </motion.div>
              ) : (
                <motion.div key="a" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <button className="btn btn--alarm btn--sm" onClick={() => onAct(r, 'verified')}>✓ Tasdiqlash (−{pen} ball)</button>
                  <button className="btn btn--sm" onClick={() => setRejecting(true)}>✕ Rad etish</button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ) : (
          <div className="modcard__actions">
            <button className="btn btn--sm" onClick={() => onAct(r, 'pending')}>↺ Navbatga qaytarish</button>
          </div>
        )}
      </div>

      <AnimatePresence>
        {flash && (
          <motion.div
            className={`stamp ${flash === 'ok' ? '' : 'stamp--gray'}`}
            style={{ top: '30%', left: '35%', fontSize: 30 }}
            initial={{ scale: 3, opacity: 0, rotate: -30 }}
            animate={{ scale: 1, opacity: 1, rotate: -12 }}
            transition={{ type: 'spring', stiffness: 420, damping: 15 }}
          >
            {flash === 'ok' ? 'Tasdiqlandi' : 'Rad etildi'}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}
