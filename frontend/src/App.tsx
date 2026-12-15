import { AnimatePresence } from 'framer-motion';
import { useEffect } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { Page } from './components/bits';
import { Footer, Nav, Ticker } from './components/Layout';
import AdminPage from './pages/AdminPage';
import CabinetPage from './pages/CabinetPage';
import Home from './pages/Home';
import MapPage from './pages/MapPage';
import PromosPage from './pages/PromosPage';
import ReportPage from './pages/ReportPage';
import ReportsPage from './pages/ReportsPage';
import StorePage from './pages/StorePage';
import TgPage from './pages/TgPage';

function NotFound() {
  return (
    <Page>
      <div className="wrap phead" style={{ minHeight: '50vh' }}>
        <h1>404 — muddati<br />o'tgan sahifa</h1>
        <p><Link className="btn" to="/" style={{ marginTop: 24 }}>Bosh sahifa</Link></p>
      </div>
    </Page>
  );
}

export default function App() {
  const location = useLocation();
  const isMap = location.pathname === '/map';
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  // Telegram Web App — sayt "qobig'i"siz alohida ilova
  if (location.pathname.startsWith('/tg')) return <TgPage />;

  return (
    <>
      <Nav />
      {!isMap && <Ticker />}
      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname}>
          <Route path="/" element={<Home />} />
          <Route path="/map" element={<MapPage />} />
          <Route path="/store/:id" element={<StorePage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/report" element={<ReportPage />} />
          <Route path="/promos" element={<PromosPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/cabinet" element={<CabinetPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </AnimatePresence>
      {!isMap && <Footer />}
    </>
  );
}
