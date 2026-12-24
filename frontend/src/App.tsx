import { AnimatePresence } from 'framer-motion';
import { useEffect, useState } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { db, type Promo } from './api';
import { Page } from './components/bits';
import CartDrawer from './components/CartDrawer';
import { Footer, Nav, Ticker } from './components/Layout';
import AdminPage from './pages/AdminPage';
import CabinetPage from './pages/CabinetPage';
import Home from './pages/Home';
import MapPage from './pages/MapPage';
import MarketPage from './pages/MarketPage';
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
  const [cartOpen, setCartOpen] = useState(false);
  const [cartStoreId, setCartStoreId] = useState<string | undefined>();
  const [quickPromo, setQuickPromo] = useState<Promo | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  useEffect(() => {
    db.expireOverdueReservations();
    const timer = setInterval(() => db.expireOverdueReservations(), 30_000);
    return () => clearInterval(timer);
  }, []);

  const openCart = (storeId?: string) => {
    setQuickPromo(null);
    setCartStoreId(storeId);
    setCartOpen(true);
  };

  const openQuickPromo = (promo: Promo) => {
    setQuickPromo(promo);
    setCartStoreId(promo.storeId);
    setCartOpen(true);
  };

  // Telegram Web App renders without the site chrome
  if (location.pathname.startsWith('/tg')) return <TgPage />;

  return (
    <>
      <Nav onOpenCart={() => openCart()} />
      {!isMap && <Ticker />}
      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname}>
          <Route path="/" element={<Home onOpenCart={openCart} onQuickPromo={openQuickPromo} />} />
          <Route path="/market" element={<MarketPage onOpenCart={openCart} />} />
          <Route path="/map" element={<MapPage />} />
          <Route path="/store/:id" element={<StorePage onOpenCart={openCart} onQuickPromo={openQuickPromo} />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/report" element={<ReportPage />} />
          <Route path="/promos" element={<PromosPage onQuickPromo={openQuickPromo} />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/cabinet" element={<CabinetPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </AnimatePresence>
      {!isMap && <Footer />}
      <CartDrawer
        open={cartOpen}
        initialStoreId={cartStoreId}
        quickPromo={quickPromo}
        onClose={() => {
          setCartOpen(false);
          setQuickPromo(null);
        }}
      />
    </>
  );
}
