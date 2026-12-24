import { motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { discountPercent, useDB, type Promo } from '../api';
import { Page } from '../components/bits';
import { PromoCard } from '../components/cards';
import { money } from '../lib/util';

type Sort = 'discount' | 'ending' | 'price';

export default function PromosPage({ onQuickPromo }: { onQuickPromo?: (promo: Promo) => void }) {
  const { promos: raw } = useDB();
  const data = useMemo(() => raw.filter((p) => !p.pausedBySub), [raw]);
  const [tag, setTag] = useState('all');
  const [only50, setOnly50] = useState(false);
  const [onlyMp, setOnlyMp] = useState(false);
  const [sort, setSort] = useState<Sort>('discount');
  const tags = useMemo(() => ['all', ...new Set(data.map((p) => p.tag))], [data]);
  const saved = data.reduce((a, p) => a + (p.oldPrice - p.newPrice), 0);

  const list = useMemo(() => {
    const l = data.filter((p) => {
      if (tag !== 'all' && p.tag !== tag) return false;
      if (only50 && discountPercent(p.oldPrice, p.newPrice) < 50) return false;
      if (onlyMp && !p.marketPlus) return false;
      return true;
    });
    const by: Record<Sort, (a: (typeof l)[number], b: (typeof l)[number]) => number> = {
      discount: (a, b) => b.oldPrice / b.newPrice - a.oldPrice / a.newPrice,
      ending: (a, b) => a.endsAt.localeCompare(b.endsAt),
      price: (a, b) => a.newPrice - b.newPrice,
    };
    return [...l].sort(by[sort]);
  }, [data, tag, only50, onlyMp, sort]);

  return (
    <Page>
      <div className="wrap" style={{ paddingBottom: 96 }}>
        <header className="phead" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'end', gap: 24, flexWrap: 'wrap' }}>
          <div>
            <motion.h1 initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6 }}>
              Aksiyalar
            </motion.h1>
            <p>
              Muddati yaqinlashgan va 50% chegirmadagi halol mahsulotlar — onlayn bron qiling va doʻkondan navbatsiz olib keting.
            </p>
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
          <button type="button" className="chip" aria-pressed={only50} onClick={() => setOnly50((v) => !v)}>
            🔥 50% Chegirma
          </button>
          <button type="button" className="chip" aria-pressed={onlyMp} onClick={() => setOnlyMp((v) => !v)}>
            ⚡ MarketPlus
          </button>
          <span style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
            <span className="mono muted" style={{ fontSize: 12 }}>SARALASH:</span>
            <select className="chip" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="discount">Chegirma %</option>
              <option value="ending">Tez tugaydigan</option>
              <option value="price">Arzonroq</option>
            </select>
          </span>
        </div>

        <motion.div className="promos-grid" layout>
          {list.map((p, i) => (
            <motion.div key={p.id} layout transition={{ type: 'spring', stiffness: 300, damping: 30 }}>
              <PromoCard p={p} i={i} onReserve={onQuickPromo} />
            </motion.div>
          ))}
        </motion.div>
      </div>
    </Page>
  );
}
