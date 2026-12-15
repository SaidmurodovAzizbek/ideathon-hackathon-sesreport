import { motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { sortByDate, useDB, type ReportStatus } from '../api';
import { Page } from '../components/bits';
import { ReportCard } from '../components/cards';
import { statusLabel } from '../lib/util';

const tabs: (ReportStatus | 'all')[] = ['all', 'verified', 'pending', 'rejected'];

export default function ReportsPage() {
  const db = useDB();
  const data = sortByDate(db.reports);
  const storeById = (id: string) => db.stores.find((s) => s.id === id);
  const [st, setSt] = useState<(typeof tabs)[number]>('all');
  const [q, setQ] = useState('');

  const list = useMemo(
    () =>
      data.filter((r) => {
        const s = storeById(r.storeId);
        return (st === 'all' || r.status === st) && `${r.product} ${r.category} ${s?.name ?? ''}`.toLowerCase().includes(q.toLowerCase());
      }),
    [data, st, q],
  );

  return (
    <Page>
      <div className="wrap" style={{ paddingBottom: 96 }}>
        <header className="phead">
          <motion.h1 initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6 }}>
            Shikoyatlar<br /><span style={{ color: 'var(--alarm)' }}>lentasi</span>
          </motion.h1>
          <p>Iste'molchilar Telegram bot va sayt orqali yuborgan barcha xabarlar. Har biri moderator tomonidan tekshiriladi.</p>
        </header>
        <div className="filters">
          {tabs.map((t) => (
            <button key={t} className="chip" aria-pressed={st === t} onClick={() => setSt(t)}>
              {t === 'all' ? 'Barchasi' : statusLabel[t]}
              <span className="mono" style={{ fontSize: 12, opacity: 0.7 }}>
                {t === 'all' ? data.length : data.filter((r) => r.status === t).length}
              </span>
            </button>
          ))}
          <input className="search" placeholder="Mahsulot yoki do'kon…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {list.length ? (
          <motion.div className="reports-grid" layout>
            {list.map((r, i) => <ReportCard key={r.id} r={r} i={i} />)}
          </motion.div>
        ) : (
          <div className="empty">Hech narsa topilmadi</div>
        )}
      </div>
    </Page>
  );
}
