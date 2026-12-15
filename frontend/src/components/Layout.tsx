import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useDB } from '../api';
import { BOT_URL } from '../lib/config';
import { daysBetween } from '../lib/util';
import { Icon } from './bits';

const links = [
  { to: '/map', label: 'Xarita' },
  { to: '/reports', label: 'Shikoyatlar' },
  { to: '/promos', label: 'Aksiyalar' },
  { to: '/cabinet', label: "Do'konlar uchun" },
];

export function Nav() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <header className="nav">
      <div className="wrap nav__in">
        <Link to="/" className="logo" aria-label="SesReport bosh sahifa">
          <span className="logo__mark">S!</span>
          ses<span style={{ color: 'var(--alarm)' }}>·</span>report
        </Link>
        <nav className="nav__links">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} className="nav__link">
              {({ isActive }) => (
                <>
                  {isActive && <motion.span layoutId="navpill" className="pill" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
                  {l.label}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <Link to="/report" className="btn btn--alarm btn--sm nav__cta">
          {Icon.send} Xabar berish
        </Link>
        <button className="nav__burger" aria-label="Menyu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <motion.svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" animate={{ rotate: open ? 180 : 0 }}>
            <path d={open ? 'M4 4L16 16' : 'M3 6H17'} />
            <path d={open ? 'M4 16L16 4' : 'M3 14H17'} />
          </motion.svg>
        </button>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div
            className="nav__mobile"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            style={{ overflow: 'hidden' }}
          >
            {links.map((l, i) => (
              <motion.div key={l.to} initial={{ x: -20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.05 * i }}>
                <Link to={l.to}>{l.label}</Link>
              </motion.div>
            ))}
            <Link to="/report" className="btn btn--alarm" style={{ marginTop: 12, alignSelf: 'flex-start' }}>
              {Icon.send} Xabar berish
            </Link>
            <a href={BOT_URL} target="_blank" rel="noreferrer" className="btn" style={{ marginTop: 8, alignSelf: 'flex-start' }}>
              Telegram bot
            </a>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

export function Ticker() {
  const { reports, stores } = useDB();
  const storeById = (id: string) => stores.find((s) => s.id === id);
  const items = [...reports].sort((a, b) => b.reportedAt.localeCompare(a.reportedAt)).filter((r) => r.status !== 'rejected').slice(0, 10).map((r) => ({
    id: r.id,
    product: r.product,
    store: storeById(r.storeId)?.name ?? '',
    days: daysBetween(r.expiredOn, r.reportedAt),
  }));
  const row = [...items, ...items];
  return (
    <div className="ticker" aria-label="So'nggi shikoyatlar">
      <div className="ticker__track">
        {row.map((it, i) => (
          <span className="ticker__item" key={`${it.id}-${i}`}>
            <span>✕</span> {it.product} <b>@ {it.store}</b> <span className="neg">−{it.days} kun</span>
          </span>
        ))}
      </div>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap">
        <motion.div
          className="footer__big"
          initial={{ letterSpacing: '0.04em', opacity: 0 }}
          whileInView={{ letterSpacing: '-0.06em', opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 1.2, ease: [0.2, 0.8, 0.2, 1] }}
        >
          ses<span>!</span>report
        </motion.div>
        <div className="footer__links">
          <Link to="/report">Xabar berish</Link>
          <Link to="/cabinet">Do'kon kabineti</Link>
          <Link to="/admin">Moderatsiya</Link>
          <Link to="/tg">Telegram Web App (demo)</Link>
          <a href={BOT_URL} target="_blank" rel="noreferrer">Telegram bot</a>
        </div>
        <div className="footer__row">
          <span>© {new Date().getFullYear()} SesReport — iste'molchilar uchun ochiq platforma</span>
          <span>Ideathon hackathon · Toshkent</span>
        </div>
      </div>
    </footer>
  );
}
