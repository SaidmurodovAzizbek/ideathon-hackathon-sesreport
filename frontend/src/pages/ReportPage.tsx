import { motion } from 'framer-motion';
import { Link, useSearchParams } from 'react-router-dom';
import { Icon, Page } from '../components/bits';
import ReportWizard from '../components/ReportWizard';
import { BOT_URL } from '../lib/config';

export default function ReportPage() {
  const [sp] = useSearchParams();
  return (
    <Page>
      <div className="wrap report-layout">
        <header className="phead" style={{ paddingBottom: 0 }}>
          <motion.h1 initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6 }}>
            Xabar<br /><span style={{ color: 'var(--alarm)' }}>berish</span>
          </motion.h1>
          <p>To'rt qadam: do'kon, ikki rasm, mahsulot ma'lumoti va tasdiqlash. Har bir xabar moderator tomonidan tekshiriladi.</p>
          <div className="report-aside">
            <div className="mono" style={{ fontSize: 12 }}>TEZROQMI?</div>
            <p style={{ margin: '6px 0 12px', fontSize: 15 }}>Telegram bot orqali — lokatsiya yuborasiz, bot o'zi yaqin do'konlarni topadi.</p>
            <a className="btn btn--sm" href={BOT_URL} target="_blank" rel="noreferrer">{Icon.send} Botni ochish</a>
          </div>
          <div className="report-aside" style={{ background: 'var(--card)' }}>
            <div className="mono" style={{ fontSize: 12 }}>QOIDALAR</div>
            <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 15 }}>
              <li>Bir do'kon haqida kuniga 1 ta xabar</li>
              <li>Kuniga jami 5 tagacha xabar</li>
              <li>Rasm aniq, sana o'qiladigan bo'lsin</li>
            </ul>
          </div>
          <Link to="/reports" className="mono muted" style={{ fontSize: 13, display: 'inline-block', marginTop: 16 }}>Shikoyatlar lentasi →</Link>
        </header>
        <div style={{ paddingTop: 'clamp(36px, 6vw, 72px)', paddingBottom: 96 }}>
          <ReportWizard initialStore={sp.get('store') ?? undefined} />
        </div>
      </div>
    </Page>
  );
}
