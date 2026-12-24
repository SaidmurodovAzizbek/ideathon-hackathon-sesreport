import { motion, useScroll, useTransform } from 'framer-motion';
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { sortByDate, useDB, type Promo } from '../api';
import { Counter, Grade, Icon, Page, Reveal } from '../components/bits';
import { ProductCard, PromoCard, ReportCard } from '../components/cards';
import HeroLabel from '../components/HeroLabel';
import TelegramDemo from '../components/TelegramDemo';
import { BOT_URL } from '../lib/config';
import { gradeColor, gradeLabel, kindLabel } from '../lib/util';

const lineAnim = {
  hidden: { y: '110%' },
  show: (i: number) => ({ y: '0%', transition: { delay: 0.1 + i * 0.12, duration: 0.8, ease: [0.2, 0.8, 0.2, 1] as const } }),
};

export default function Home({
  onOpenCart,
  onQuickPromo,
}: {
  onOpenCart?: (storeId?: string) => void;
  onQuickPromo?: (promo: Promo) => void;
}) {
  const db = useDB();
  const { stores, promos, products } = db;
  const reports = sortByDate(db.reports);
  const verified = reports.filter((r) => r.status === 'verified').length;
  const sorted = [...stores].sort((a, b) => b.trust - a.trust);
  const best = sorted.slice(0, 5);
  const worst = sorted.slice(-5).reverse();
  const featuredProducts = products
    .filter((p) => p.status === 'active')
    .sort((a, b) => Number(Boolean(b.marketPlus)) - Number(Boolean(a.marketPlus)))
    .slice(0, 4);

  const stepsRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: stepsRef, offset: ['start end', 'end start'] });
  const stepsX = useTransform(scrollYProgress, [0, 1], ['6%', '-6%']);

  return (
    <Page>
      <section className="hero">
        <div className="wrap hero__grid">
          <div>
            <motion.span className="eyebrow" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
              <span className="dot" /> Sifat nazorati + Click & Collect mahalliy marketpleys
            </motion.span>
            <motion.h1 initial="hidden" animate="show" style={{ marginTop: 24 }}>
              <span className="line"><motion.span variants={lineAnim} custom={0}>Muddati</motion.span></span>
              <span className="line">
                <motion.span variants={lineAnim} custom={1}>
                  <span className="strike">
                    o'tganmi
                    <svg viewBox="0 0 100 20" preserveAspectRatio="none">
                      <motion.path
                        d="M2 14 C 30 4, 60 18, 98 6"
                        fill="none" stroke="var(--alarm)" strokeWidth="5" strokeLinecap="round"
                        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
                        transition={{ delay: 1, duration: 0.6, ease: 'easeInOut' }}
                      />
                    </svg>
                  </span>
                  ?
                </motion.span>
              </span>
              <span className="line"><motion.span variants={lineAnim} custom={2} className="hl">Suratga ol.</motion.span></span>
              <span className="line"><motion.span variants={lineAnim} custom={3}>Yoki bron qil.</motion.span></span>
            </motion.h1>
            <motion.p className="hero__lead" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }}>
              Ishonchli mahalliy doʻkonlarning katalogini onlayn koʻring, <b>50% aksiyalarni</b> oldindan bron qilib
              qoʻying va borib tayyor paketni <b>navbatsiz</b> olib keting.
            </motion.p>
            <motion.div className="hero__cta" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1 }}>
              <Link className="btn btn--ink" to="/market">{Icon.bag} Doʻkonlardan bron qilish</Link>
              <Link className="btn btn--alarm" to="/report">{Icon.send} Shikoyat yuborish</Link>
              <Link className="btn" to="/map">Yaqin do'konlar {Icon.arrow}</Link>
            </motion.div>
          </div>
          <HeroLabel />
        </div>
      </section>

      <section className="wrap" style={{ marginTop: -24 }}>
        <Reveal>
          <div className="stats">
            <div className="stat"><div className="stat__n"><Counter to={340 + stores.length} /></div><div className="stat__l">Do'konlar xaritada</div></div>
            <div className="stat"><div className="stat__n" style={{ color: 'var(--fresh)' }}><Counter to={420 + products.length} /></div><div className="stat__l">Bron uchun tovarlar</div></div>
            <div className="stat"><div className="stat__n" style={{ color: 'var(--alarm)' }}><Counter to={812 + verified} /></div><div className="stat__l">Sifat tekshiruvlari</div></div>
            <div className="stat"><div className="stat__n" style={{ color: 'var(--mustard)' }}><Counter to={96 + promos.length} /></div><div className="stat__l">50% gacha aksiyalar</div></div>
          </div>
        </Reveal>
      </section>

      <section className="section" style={{ paddingBottom: 0 }}>
        <div className="wrap">
          <div className="section__head">
            <Reveal>
              <span className="mp-badge" style={{ marginBottom: 10 }}>{Icon.bolt} MarketPlus · Oʻzi olib ketish</span>
              <h2>Oldindan bron.<br /><span style={{ color: 'var(--fresh)' }}>Navbatsiz xarid.</span></h2>
            </Reveal>
            <Reveal delay={0.1}>
              <p className="muted">
                Yetkazib berishga pul toʻlamang: mahallangizdagi doʻkondan mahsulotlarni savatga yigʻing, soatni belgilang
                va yoʻl-yoʻlakay tayyor paketni PIN-kod bilan olib keting.
              </p>
            </Reveal>
          </div>
          <div className="products-grid">
            {featuredProducts.map((p, i) => (
              <ProductCard key={p.id} product={p} i={i} onOpenCart={onOpenCart} />
            ))}
          </div>
          <div style={{ marginTop: 28, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <Link className="btn btn--ink" to="/market">{Icon.bag} Barcha mahsulotlar va bron {Icon.arrow}</Link>
            <Link className="btn" to="/cabinet">Doʻkon egasimisiz? Mahsulot qoʻshish →</Link>
          </div>
        </div>
      </section>

      <section className="section section--ink" style={{ marginTop: 'clamp(64px, 9vw, 120px)', overflow: 'hidden' }} ref={stepsRef}>
        <div className="wrap">
          <div className="section__head">
            <Reveal><h2>Uch qadam.<br /><span style={{ color: 'var(--mustard)' }}>Bir daqiqa.</span></h2></Reveal>
            <Reveal delay={0.1}><p className="muted">Ro'yxatdan o'tish shart emas. Telegram bor bo'lsa — yetarli. Har bir xabar moderator tomonidan tekshiriladi.</p></Reveal>
          </div>
          <motion.div className="steps" style={{ x: stepsX }}>
            {[
              { icon: Icon.pin, t: "Do'konni belgilang", d: "Lokatsiya yuboring — platforma eng yaqin ishonchli do'konlarni va bor tovarlarni ko'rsatadi." },
              { icon: Icon.bag, t: 'Bron yoki Xabar', d: "Mahsulotni borish vaqtingizga bron qiling yoki muddati o'tgan tovarni 2 surat bilan yuboring." },
              { icon: Icon.shield, t: 'Navbatsiz oling', d: "Do'kon paketni 'TAYYOR' qiladi — 4-xonali PIN bilan navbat kutmay olib ketasiz." },
            ].map((s, i) => (
              <Reveal key={i} delay={i * 0.12} className="step">
                <motion.span className="step__icon" whileHover={{ rotate: 12, scale: 1.1 }}>{s.icon}</motion.span>
                <div className="step__n">0{i + 1}</div>
                <h3>{s.t}</h3>
                <p>{s.d}</p>
              </Reveal>
            ))}
          </motion.div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="section__head">
            <Reveal><h2>Ishonch<br />darajasi</h2></Reveal>
            <Reveal delay={0.1}>
              <p className="muted">
                Har bir do'kon 0–100 ball oladi. Tasdiqlangan shikoyat ballni tushiradi, vaqt o'tishi va
                vijdonli munosabat (aksiyalar, tez javob) uni qaytaradi.
              </p>
            </Reveal>
          </div>
          <div className="scale">
            {(['A', 'B', 'C', 'D'] as const).map((g, i) => {
              const ranges = { A: '85–100', B: '70–84', C: '50–69', D: '0–49' };
              const fill = { A: 1, B: 0.78, C: 0.6, D: 0.35 };
              return (
                <Reveal key={g} delay={i * 0.08} className="scale__item">
                  <div className="scale__grade" style={{ color: gradeColor[g] }}>{g}</div>
                  <div style={{ fontWeight: 700 }}>{gradeLabel[g]}</div>
                  <div className="scale__range muted">{ranges[g]} ball</div>
                  <div className="scale__bar">
                    <motion.i
                      style={{ background: gradeColor[g] }}
                      initial={{ scaleX: 0 }}
                      whileInView={{ scaleX: fill[g] }}
                      viewport={{ once: true }}
                      transition={{ delay: 0.3 + i * 0.1, duration: 1, ease: [0.16, 1, 0.3, 1] }}
                    />
                  </div>
                </Reveal>
              );
            })}
          </div>

          <div className="boards" style={{ marginTop: 48 }}>
            {[
              { title: 'Eng ishonchli', list: best, color: 'var(--fresh)' },
              { title: "Ehtiyot bo'ling", list: worst, color: 'var(--alarm)' },
            ].map((b, bi) => (
              <Reveal key={b.title} delay={bi * 0.1}>
                <div className="card board">
                  <div className="board__head">
                    <h3>{b.title}</h3>
                    <span className="mono" style={{ color: b.color, fontWeight: 700 }}>{bi === 0 ? '▲ TOP 5' : '▼ PAST 5'}</span>
                  </div>
                  {b.list.map((s, i) => (
                    <motion.div key={s.id} initial={{ opacity: 0, x: bi ? 20 : -20 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: 0.15 + i * 0.07 }}>
                      <Link to={`/store/${s.id}`} className="board__row">
                        <span className="board__rank">#{i + 1}</span>
                        <span>
                          <div className="board__name">{s.name}</div>
                          <div className="board__sub">{kindLabel[s.kind]} · {s.district} · {s.reportsVerified} tasdiqlangan</div>
                        </span>
                        <Grade score={s.trust} />
                      </Link>
                    </motion.div>
                  ))}
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="section__head">
            <Reveal><h2>So'nggi<br /><span style={{ color: 'var(--alarm)' }}>shikoyatlar</span></h2></Reveal>
            <Reveal delay={0.1}><Link className="btn" to="/reports">Barchasi {Icon.arrow}</Link></Reveal>
          </div>
          <div className="reports-grid">
            {reports.slice(0, 3).map((r, i) => <ReportCard key={r.id} r={r} i={i} />)}
          </div>
        </div>
      </section>

      <section className="section" style={{ background: 'var(--paper-2)', borderTop: 'var(--bw) solid var(--ink)', borderBottom: 'var(--bw) solid var(--ink)' }}>
        <div className="wrap">
          <div className="section__head">
            <Reveal><h2>Halol do'kon —<br />arzon narx</h2></Reveal>
            <Reveal delay={0.1}>
              <p className="muted">
                Do'konlar muddati yaqinlashgan va 50% chegirmadagi mahsulotlarni yashirmasdan sotishi mumkin.
                Hozirning oʻzida bron qiling va borib navbatsiz olib keting.
              </p>
            </Reveal>
          </div>
          <div className="promos-grid">
            {promos.filter((p) => !p.pausedBySub).slice(0, 4).map((p, i) => (
              <PromoCard key={p.id} p={p} i={i} onReserve={onQuickPromo} />
            ))}
          </div>
          <div style={{ marginTop: 32 }}><Link className="btn btn--ink" to="/promos">Barcha aksiyalar {Icon.arrow}</Link></div>
        </div>
      </section>

      <section className="section section--ink">
        <div className="wrap tg">
          <div>
            <Reveal><span className="eyebrow" style={{ color: 'var(--ink)' }}>✈ Telegram bot + Web App</span></Reveal>
            <Reveal delay={0.05}><h2 style={{ marginTop: 20 }}>Cho'ntagingizdagi<br /><span style={{ color: 'var(--alarm)' }}>SES va Bozor</span></h2></Reveal>
            <Reveal delay={0.1}>
              <p className="muted" style={{ fontSize: 19, maxWidth: 520, margin: '24px 0 32px' }}>
                Bot ichida xarita, do'konlar katalogi, oldindan bron qilish va aksiyalar — alohida ilova o'rnatish shart emas.
              </p>
            </Reveal>
            <Reveal delay={0.15}>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                <a className="btn btn--alarm" href={BOT_URL} target="_blank" rel="noreferrer">{Icon.send} Botni ochish</a>
                <Link className="btn" to="/tg">Web App demosi {Icon.arrow}</Link>
              </div>
            </Reveal>
          </div>
          <TelegramDemo />
        </div>
      </section>
    </Page>
  );
}
