import { motion } from 'framer-motion';
import { useState, type ReactNode } from 'react';
import { Page } from './bits';

/** Demo kirish: haqiqiy autentifikatsiya backend bilan (Telegram login) qo'shiladi */
export default function DemoGate({ role, title, text, children }: { role: string; title: string; text: string; children: ReactNode }) {
  const key = `sesreport-role-${role}`;
  const [ok, setOk] = useState(() => {
    try {
      return sessionStorage.getItem(key) === '1';
    } catch {
      return false;
    }
  });
  if (ok) return <>{children}</>;
  return (
    <Page>
      <div className="wrap gate">
        <motion.div className="card gate__card" initial={{ rotate: -3, y: 30, opacity: 0 }} animate={{ rotate: -1, y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 160, damping: 16 }}>
          <span className="eyebrow"><span className="dot" /> Demo rejim</span>
          <h1 style={{ fontSize: 'clamp(32px, 5vw, 52px)', margin: '20px 0 12px' }}>{title}</h1>
          <p className="muted" style={{ margin: '0 0 24px' }}>{text}</p>
          <button
            className="btn btn--ink"
            onClick={() => {
              try {
                sessionStorage.setItem(key, '1');
              } catch {
                /* private rejim */
              }
              setOk(true);
            }}
          >
            Demo sifatida kirish →
          </button>
          <p className="mono muted" style={{ fontSize: 12, marginTop: 20 }}>Haqiqiy versiyada kirish Telegram orqali bo'ladi va rol serverda tekshiriladi.</p>
        </motion.div>
      </div>
    </Page>
  );
}
