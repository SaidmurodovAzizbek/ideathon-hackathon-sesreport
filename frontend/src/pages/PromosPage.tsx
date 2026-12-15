import { motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { useDB } from '../api';
import { Page } from '../components/bits';
import { PromoCard } from '../components/cards';
import { money } from '../lib/util';

type Sort = 'discount' | 'ending' | 'price';

export default function PromosPage() {
  const { promos: data } = useDB();
  const [tag, setTag] = useState('all');
  const [sort, setSort] = useState<Sort>('discount');
  const tags = useMemo(() => ['all', ...new Set(data.map((p) => p.tag))], [data]);
  const saved = data.reduce((a, p) => a + (p.oldPrice - p.newPrice), 0);

  const list = useMemo(() => {
    const l = data.filter((p) => tag === 'all' || p.tag === tag);
    const by: Record<Sort, (a: (typeof l)[number], b: (typeof l)[number]) => number> = {
      discount: (a, b) => b.oldPrice / b.newPrice - a.oldPrice / a.newPrice,
      ending: (a, b) => a.endsAt.localeCompare(b.endsAt),
      price: (a, b) => a.newPrice - b.newPrice,
    };
    return [...l].sort(by[sort]);
  }, [data, tag, sort]);

  return (
    <Page>
      <div className="wrap" style={{ paddingBottom: 96 }}>
        <header className="phead" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'end', gap: 24, flexWrap: 'wrap' }}>
          <div>
            <motion.h1 initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6 }}>
              Aksiyalar
            </motion.h1>
            <p>Muddati yaqinlashgan, lekin hali yaroqli mahsulotlar — halol narxda. Isrofni kamaytiramiz, birga tejaymiz.</p>
          </div>
          <motion.div
            className="card"
            style={{ padding: '18px 22px', background: 'var(--fresh-soft)' }}
            initial={{ rotate: 8, opacity: 0, scale: 0.8 }}
            animate={{ rotate: -2, opacity: 1, scale: 1 }}
            transition={{ delay: 0.3, type: 'spring' }}
          >
            <div className="mono" style={{ fontSize: 12 }}>BIR DONADAN OLSANGIZ TEJAYSIZ</div>
            <div className="display" style={{ fontSize: 34, fontWeight: 900 }}>{money(saved)}</div>
          </motion.div>
        </header>

        <div className="filters">
          {tags.map((t) => (
            <button key={t} className="chip" aria-pressed={tag === t} onClick={() => setTag(t)}>
              {t === 'all' ? 'Barchasi' : t}
            </button>
          ))}
          <span style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
            <span className="mono muted" style={{ fontSize: 12 }}>SARALASH:</span>
            <select className="chip" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="discount">Chegirma %</option>
              <option value="ending">Tez tugaydigan</option>
              <option value="price">Arzonroq</option>
            </select>
          </span>
        </div>

        {(
          <motion.div className="promos-grid" layout>
            {list.map((p, i) => (
              <motion.div key={p.id} layout transition={{ type: 'spring', stiffness: 300, damping: 30 }}>
                <PromoCard p={p} i={i} />
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>
    </Page>
  );
}
