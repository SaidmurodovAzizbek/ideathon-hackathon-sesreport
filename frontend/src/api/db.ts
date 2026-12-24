// Demo data store in localStorage, to be replaced by the API in backend/.
import { useSyncExternalStore } from 'react';
import {
  products as seedProducts,
  promos as seedPromos,
  reports as seedReports,
  reservations as seedReservations,
  stores as seedStores,
  subscriptions as seedSubscriptions,
} from './mock';
import type {
  BillingSource,
  CartItem,
  PaymentMethod,
  Product,
  ProductUnit,
  Promo,
  Report,
  ReportStatus,
  Reservation,
  Store,
  Subscription,
} from './types';

export interface State {
  stores: Store[];
  reports: Report[];
  promos: Promo[];
  products: Product[];
  subscriptions: Subscription[];
  reservations: Reservation[];
  cart: CartItem[];
  noShowCount: number;
}

// bump to reset demo data in every browser
const KEY = 'sesreport-demo-v4';
const LOG_KEY = 'sesreport-report-log-v4';

export const SUBSCRIPTION_PRICE = 149_000;
export const PAY_PER_POST_PRICE = 19_000;
export const MARKET_PLUS_PRICE = 15_000;
export const FREE_PRODUCT_LIMIT = 5;
export const GRACE_MINUTES = 45;
export const MAX_NO_SHOWS = 3;

export const seed = (): State => ({
  stores: structuredClone(seedStores),
  reports: structuredClone(seedReports),
  promos: structuredClone(seedPromos),
  products: structuredClone(seedProducts),
  subscriptions: structuredClone(seedSubscriptions),
  reservations: structuredClone(seedReservations),
  cart: [],
  noShowCount: 0,
});

const clamp = (n: number, a = 0, b = 100) => Math.max(a, Math.min(b, n));
const tones = ['#e8d6b9', '#cfe0d1', '#f0c9b8', '#d8d3ea', '#f3e2a1', '#c9dbe6'];

/** Penalty for a verified report: 5..15, growing with overdue days */
export const penaltyFor = (overdueDays: number) => clamp(5 + Math.floor(Math.max(0, overdueDays) / 7), 5, 15);
export const PROMO_BONUS = 2;
export const REPLY_BONUS = 1;

const overdueOf = (r: Report) =>
  Math.round((new Date(r.reportedAt).getTime() - new Date(r.expiredOn).getTime()) / 86_400_000);

const patchStore = (s: State, id: string, fn: (st: Store) => Partial<Store>): State => ({
  ...s,
  stores: s.stores.map((st) => (st.id === id ? { ...st, ...fn(st) } : st)),
});

export function setStatus(s: State, reportId: string, status: ReportStatus, reason?: string): State {
  const r = s.reports.find((x) => x.id === reportId);
  if (!r || r.status === status) return s;
  const pen = penaltyFor(overdueOf(r));
  let next: State = {
    ...s,
    reports: s.reports.map((x) => (x.id === reportId ? { ...x, status, rejectReason: status === 'rejected' ? reason : undefined } : x)),
  };
  if (status === 'verified')
    next = patchStore(next, r.storeId, (st) => ({ trust: clamp(st.trust - pen), trend: st.trend - pen, reportsVerified: st.reportsVerified + 1 }));
  if (r.status === 'verified')
    next = patchStore(next, r.storeId, (st) => ({ trust: clamp(st.trust + pen), trend: st.trend + pen, reportsVerified: st.reportsVerified - 1 }));
  return next;
}

export type NewReport = Pick<Report, 'storeId' | 'product' | 'category' | 'expiredOn' | 'note' | 'author' | 'source'> & { photos?: string[]; video?: string; lat?: number; lng?: number };

export function addReport(s: State, data: NewReport, now = new Date()): State {
  const report: Report = {
    ...data,
    id: `r${now.getTime().toString(36)}`,
    reportedAt: now.toISOString(),
    status: 'pending',
    photoTone: tones[s.reports.length % tones.length],
  };
  return {
    ...patchStore(s, data.storeId, (st) => ({ reportsTotal: st.reportsTotal + 1 })),
    reports: [report, ...s.reports],
  };
}

export interface NewStore {
  name: string;
  address: string;
  lat: number;
  lng: number;
  kind: Store['kind'];
}

export function addStore(s: State, d: NewStore, now = new Date()): [State, string] {
  const name = d.name.trim();
  if (name.length < 2) throw new Error("Do'kon nomini yozing");
  if (!Number.isFinite(d.lat) || !Number.isFinite(d.lng)) throw new Error("Do'kon joylashuvi belgilanmagan");
  const id = `n${now.getTime().toString(36)}`;
  const store: Store = {
    id, name, kind: d.kind, address: d.address.trim() || "Manzil ko'rsatilmagan", district: "Yangi qo'shilgan",
    lat: d.lat, lng: d.lng, trust: 80, trend: 0, reportsTotal: 0, reportsVerified: 0, openHours: '08:00–22:00', custom: true,
  };
  return [{ ...s, stores: [...s.stores, store] }, id];
}

export function mergeStores(s: State, extra: Store[]): State {
  const known = new Set(s.stores.map((x) => x.id));
  const fresh = extra.filter((x) => !known.has(x.id));
  return fresh.length ? { ...s, stores: [...s.stores, ...fresh] } : s;
}

export function replyTo(s: State, reportId: string, text: string, now = new Date()): State {
  const r = s.reports.find((x) => x.id === reportId);
  if (!r || !text.trim()) return s;
  const first = !r.reply;
  const next: State = { ...s, reports: s.reports.map((x) => (x.id === reportId ? { ...x, reply: { text: text.trim(), at: now.toISOString() } } : x)) };
  return first ? patchStore(next, r.storeId, (st) => ({ trust: clamp(st.trust + REPLY_BONUS), trend: st.trend + REPLY_BONUS })) : next;
}

// ---------- Subscription & Tariff Helpers ----------

export function getStoreSubscription(s: State, storeId: string, now = new Date()): Subscription | undefined {
  return s.subscriptions.find(
    (sub) => sub.storeId === storeId && sub.status === 'active' && new Date(sub.endsAt).getTime() > now.getTime(),
  );
}

export function hasActiveSubscription(s: State, storeId: string, now = new Date()): boolean {
  return Boolean(getStoreSubscription(s, storeId, now));
}

export function discountPercent(price: number, salePrice?: number): number {
  if (!salePrice || salePrice <= 0 || salePrice >= price) return 0;
  return Math.round((1 - salePrice / price) * 100);
}

export function isSaleActive(p: Pick<Product, 'price' | 'salePrice' | 'saleEndsAt'>, now = new Date()): boolean {
  if (!p.salePrice || p.salePrice <= 0 || p.salePrice >= p.price) return false;
  if (p.saleEndsAt && new Date(p.saleEndsAt).getTime() <= now.getTime()) return false;
  return true;
}

export function effectivePrice(p: Pick<Product, 'price' | 'salePrice' | 'saleEndsAt'>, now = new Date()): number {
  return isSaleActive(p, now) ? p.salePrice! : p.price;
}

export function availableStock(p: Pick<Product, 'stockQty' | 'reservedQty'>): number {
  return Math.max(0, p.stockQty - p.reservedQty);
}

export function subscribeStore(s: State, storeId: string, now = new Date()): State {
  const startedAt = now.toISOString();
  const endsAt = new Date(now.getTime() + 30 * 86_400_000).toISOString();
  const sub: Subscription = {
    storeId,
    plan: 'monthly_pro',
    pricePaid: SUBSCRIPTION_PRICE,
    startedAt,
    endsAt,
    status: 'active',
  };
  const others = s.subscriptions.filter((x) => x.storeId !== storeId);
  return {
    ...s,
    subscriptions: [sub, ...others],
    products: s.products.map((p) => (p.storeId === storeId && p.status === 'paused_limit' ? { ...p, status: 'active' } : p)),
    promos: s.promos.map((pr) => (pr.storeId === storeId && pr.pausedBySub ? { ...pr, pausedBySub: false } : pr)),
  };
}

/** Edge case: When a store's monthly subscription expires */
export function expireSubscription(s: State, storeId: string): State {
  let activeKept = 0;
  const products = s.products.map((p) => {
    if (p.storeId !== storeId) return p;
    // Revert 50%+ discounts that were created for free under subscription
    const dropSubSale = p.billingSource === 'subscription' && discountPercent(p.price, p.salePrice) >= 50;
    const cleaned: Product = dropSubSale
      ? { ...p, salePrice: undefined, saleEndsAt: undefined, billingSource: 'standard', marketPlus: false }
      : p;
    if (cleaned.status === 'active') {
      activeKept += 1;
      if (activeKept > FREE_PRODUCT_LIMIT) {
        return { ...cleaned, status: 'paused_limit' as const };
      }
    }
    return cleaned;
  });

  const promos = s.promos.map((pr) => {
    if (pr.storeId !== storeId) return pr;
    const off = discountPercent(pr.oldPrice, pr.newPrice);
    if (pr.billingSource === 'subscription' && off >= 50) {
      return { ...pr, pausedBySub: true, marketPlus: false };
    }
    return pr;
  });

  return {
    ...s,
    subscriptions: s.subscriptions.map((sub) => (sub.storeId === storeId ? { ...sub, status: 'expired' } : sub)),
    products,
    promos,
  };
}

// ---------- Promos ----------

export interface PromoOptions {
  enforceTariff?: boolean;
  payPerPostPaid?: boolean;
}

export function addPromo(s: State, p: Omit<Promo, 'id'>, now = new Date(), opts?: PromoOptions): State {
  if (p.newPrice <= 0 || p.newPrice >= p.oldPrice) throw new Error("Yangi narx eski narxdan past bo'lishi kerak");
  const off = discountPercent(p.oldPrice, p.newPrice);
  const subscribed = hasActiveSubscription(s, p.storeId, now);
  let billingSource: BillingSource = p.billingSource ?? 'standard';

  if (opts?.enforceTariff && off >= 50) {
    if (subscribed) {
      billingSource = 'subscription';
    } else if (opts.payPerPostPaid) {
      billingSource = 'pay_per_post';
    } else {
      throw new Error("50% chegirmali aksiya e'loni uchun bir martalik to'lov qiling yoki oylik obunani yoqing");
    }
  } else if (off >= 50) {
    billingSource = subscribed ? 'subscription' : p.billingSource ?? 'pay_per_post';
  }

  const promo: Promo = {
    ...p,
    id: `p${now.getTime().toString(36)}`,
    billingSource,
  };
  const next = { ...s, promos: [promo, ...s.promos] };
  return patchStore(next, p.storeId, (st) => ({ trust: clamp(st.trust + PROMO_BONUS), trend: st.trend + PROMO_BONUS }));
}

export function removePromo(s: State, id: string): State {
  return { ...s, promos: s.promos.filter((p) => p.id !== id) };
}

// ---------- Products & MarketPlus ----------

export interface NewProductInput {
  storeId: string;
  name: string;
  category: string;
  price: number;
  salePrice?: number;
  saleHours?: number;
  stockQty: number;
  unit: ProductUnit;
  image?: string;
  video?: string;
  marketPlus?: boolean;
}

export interface AddProductOptions {
  payPerPostPaid?: boolean;
}

export function addProduct(s: State, d: NewProductInput, opts?: AddProductOptions, now = new Date()): State {
  const name = d.name.trim();
  if (name.length < 2) throw new Error('Mahsulot nomini kiriting');
  if (!Number.isFinite(d.price) || d.price <= 0) throw new Error("Narx 0 dan katta bo'lishi kerak");
  if (!Number.isFinite(d.stockQty) || d.stockQty < 0) throw new Error("Qoldiq soni manfiy bo'lishi mumkin emas");
  if (d.salePrice !== undefined && d.salePrice > 0 && d.salePrice >= d.price) {
    throw new Error("Aksiya narxi asosiy narxdan past bo'lishi kerak");
  }

  const subscribed = hasActiveSubscription(s, d.storeId, now);
  const storeActiveCount = s.products.filter((p) => p.storeId === d.storeId && p.status === 'active').length;

  if (!subscribed && storeActiveCount >= FREE_PRODUCT_LIMIT) {
    throw new Error(
      `Obunasiz rejimda maksimal ${FREE_PRODUCT_LIMIT} ta faol mahsulot joylash mumkin. Cheksiz va bepul kiritish uchun Oylik Obunani yoqing.`,
    );
  }

  const off = discountPercent(d.price, d.salePrice);
  let billingSource: BillingSource = 'standard';
  if (off >= 50) {
    if (subscribed) {
      billingSource = 'subscription';
    } else if (opts?.payPerPostPaid) {
      billingSource = 'pay_per_post';
    } else {
      throw new Error("50% va undan yuqori chegirmali aksiya uchun bir martalik to'lov amalga oshiring yoki Oylik Obuna oling.");
    }
  } else if (subscribed) {
    billingSource = 'subscription';
  }

  const saleEndsAt =
    d.salePrice && d.salePrice > 0
      ? new Date(now.getTime() + Math.max(1, d.saleHours ?? 24) * 3_600_000).toISOString()
      : undefined;

  const product: Product = {
    id: `prd${now.getTime().toString(36)}${s.products.length}`,
    storeId: d.storeId,
    name,
    category: d.category.trim() || 'Oziq-ovqat',
    price: Math.round(d.price),
    salePrice: d.salePrice && d.salePrice > 0 ? Math.round(d.salePrice) : undefined,
    saleEndsAt,
    stockQty: Math.floor(d.stockQty),
    reservedQty: 0,
    unit: d.unit,
    image: d.image,
    video: d.video,
    tone: tones[s.products.length % tones.length],
    marketPlus: Boolean(d.marketPlus),
    billingSource,
    status: 'active',
    createdAt: now.toISOString(),
  };

  let next: State = { ...s, products: [product, ...s.products] };
  if (off >= 30) {
    next = patchStore(next, d.storeId, (st) => ({ trust: clamp(st.trust + PROMO_BONUS), trend: st.trend + PROMO_BONUS }));
  }
  return next;
}

export function adjustProductStock(s: State, productId: string, delta: number): State {
  return {
    ...s,
    products: s.products.map((p) => {
      if (p.id !== productId) return p;
      const nextStock = Math.max(p.reservedQty, p.stockQty + delta);
      return { ...p, stockQty: nextStock };
    }),
  };
}

export function toggleProductMarketPlus(s: State, productId: string): State {
  return {
    ...s,
    products: s.products.map((p) => (p.id === productId ? { ...p, marketPlus: !p.marketPlus } : p)),
  };
}

export function removeProduct(s: State, productId: string): State {
  const target = s.products.find((p) => p.id === productId);
  if (!target) return s;
  if (target.reservedQty > 0) {
    throw new Error("Faol bronga biriktirilgan mahsulotni o'chirib bo'lmaydi");
  }
  return {
    ...s,
    products: s.products.filter((p) => p.id !== productId),
    cart: s.cart.filter((c) => c.productId !== productId),
  };
}

// ---------- Cart & Click-and-Collect Reservations ----------

export function setCartItemQty(s: State, productId: string, qty: number): State {
  const product = s.products.find((p) => p.id === productId);
  if (!product || product.status !== 'active') return s;
  const maxAvail = availableStock(product);
  const clamped = Math.min(Math.max(0, Math.floor(qty)), maxAvail);

  const exists = s.cart.some((c) => c.productId === productId);
  if (clamped === 0) {
    return exists ? { ...s, cart: s.cart.filter((c) => c.productId !== productId) } : s;
  }
  if (exists) {
    return { ...s, cart: s.cart.map((c) => (c.productId === productId ? { ...c, qty: clamped } : c)) };
  }
  return { ...s, cart: [...s.cart, { productId, storeId: product.storeId, qty: clamped }] };
}

export function addToCart(s: State, productId: string, delta = 1): State {
  const curr = s.cart.find((c) => c.productId === productId)?.qty ?? 0;
  return setCartItemQty(s, productId, curr + delta);
}

export function clearStoreCart(s: State, storeId?: string): State {
  return {
    ...s,
    cart: storeId ? s.cart.filter((c) => c.storeId !== storeId) : [],
  };
}

export interface CreateReservationInput {
  storeId: string;
  customerName: string;
  customerPhone: string;
  pickupSlot: string; // "HH:MM"
  note?: string;
  paymentMethod: PaymentMethod;
  items?: { productId: string; qty: number }[];
}

function slotToIso(slot: string, now: Date): string {
  const [hh, mm] = slot.split(':').map((x) => Number(x));
  if (Number.isFinite(hh) && Number.isFinite(mm)) {
    const d = new Date(now);
    d.setHours(hh, mm, 0, 0);
    if (d.getTime() <= now.getTime() + 5 * 60_000) {
      d.setDate(d.getDate() + 1);
    }
    return d.toISOString();
  }
  return new Date(now.getTime() + 60 * 60_000).toISOString();
}

export function createReservation(s: State, input: CreateReservationInput, now = new Date()): [State, Reservation] {
  const cleaned = expireOverdueReservations(s, now);
  const name = input.customerName.trim();
  const phone = input.customerPhone.trim();
  if (name.length < 2) throw new Error('Ismingizni kiriting');
  if (phone.replace(/\D/g, '').length < 7) throw new Error('Telefon raqamingizni kiriting');

  if (cleaned.noShowCount >= MAX_NO_SHOWS && input.paymentMethod === 'at_pickup') {
    throw new Error(
      `${MAX_NO_SHOWS} marta bron qilingan mahsulot olib ketilmagani sababli faqat onlayn oldindan to'lov orqali bron qilish mumkin.`,
    );
  }

  const rawItems =
    input.items ??
    cleaned.cart
      .filter((c) => c.storeId === input.storeId)
      .map((c) => ({ productId: c.productId, qty: c.qty }));

  if (!rawItems.length) throw new Error("Savat bo'sh — avval mahsulot tanlang");

  const resItems = rawItems.map((it) => {
    const prd = cleaned.products.find((p) => p.id === it.productId && p.storeId === input.storeId);
    if (!prd || prd.status !== 'active') throw new Error('Mahsulot topilmadi yoki faol emas');
    if (it.qty <= 0 || availableStock(prd) < it.qty) {
      throw new Error(`"${prd.name}" mahsulotidan yetarli qoldiq yo'q (mavjud: ${availableStock(prd)} ${prd.unit})`);
    }
    const unitPrice = effectivePrice(prd, now);
    return {
      productId: prd.id,
      name: prd.name,
      qty: it.qty,
      unit: prd.unit,
      unitPrice,
      originalPrice: prd.price,
    };
  });

  const totalAmount = resItems.reduce((acc, x) => acc + x.unitPrice * x.qty, 0);
  const savedAmount = resItems.reduce((acc, x) => acc + Math.max(0, x.originalPrice - x.unitPrice) * x.qty, 0);
  const pickupAt = slotToIso(input.pickupSlot, now);
  const expiresAt = new Date(new Date(pickupAt).getTime() + GRACE_MINUTES * 60_000).toISOString();
  const seedNum = (now.getTime() + cleaned.reservations.length * 997) % 9000;
  const code = String(1000 + Math.abs(seedNum));

  const reservation: Reservation = {
    id: `res${now.getTime().toString(36)}${cleaned.reservations.length}`,
    code,
    storeId: input.storeId,
    customerName: name,
    customerPhone: phone,
    note: (input.note ?? '').trim(),
    pickupSlot: input.pickupSlot,
    pickupAt,
    expiresAt,
    items: resItems,
    totalAmount,
    savedAmount,
    paymentMethod: input.paymentMethod,
    paymentStatus: input.paymentMethod === 'online' ? 'paid' : 'unpaid',
    status: 'pending',
    createdAt: now.toISOString(),
  };

  const qtyMap = new Map(resItems.map((i) => [i.productId, i.qty]));
  const nextProducts = cleaned.products.map((p) =>
    qtyMap.has(p.id) ? { ...p, reservedQty: p.reservedQty + (qtyMap.get(p.id) ?? 0) } : p,
  );
  const nextCart = input.items ? cleaned.cart : cleaned.cart.filter((c) => c.storeId !== input.storeId);

  return [
    {
      ...cleaned,
      products: nextProducts,
      reservations: [reservation, ...cleaned.reservations],
      cart: nextCart,
    },
    reservation,
  ];
}

/** Seller marks packaged items as READY for fast queue-free pickup */
export function markReservationReady(s: State, reservationId: string): State {
  return {
    ...s,
    reservations: s.reservations.map((r) =>
      r.id === reservationId && r.status === 'pending' ? { ...r, status: 'ready' } : r,
    ),
  };
}

/** Seller hands over the order at pickup (verifies optional PIN and deducts physical stock) */
export function completeReservation(s: State, reservationId: string, pinCode?: string): State {
  const res = s.reservations.find((r) => r.id === reservationId);
  if (!res || (res.status !== 'pending' && res.status !== 'ready')) return s;
  if (pinCode !== undefined && pinCode.trim() !== res.code) {
    throw new Error("Navbatsiz olish PIN-kodi noto'g'ri!");
  }

  const qtyMap = new Map(res.items.map((i) => [i.productId, i.qty]));
  const products = s.products.map((p) => {
    const q = qtyMap.get(p.id);
    if (!q) return p;
    return {
      ...p,
      stockQty: Math.max(0, p.stockQty - q),
      reservedQty: Math.max(0, p.reservedQty - q),
    };
  });

  return {
    ...s,
    products,
    reservations: s.reservations.map((r) =>
      r.id === reservationId ? { ...r, status: 'completed', paymentStatus: 'paid' } : r,
    ),
  };
}

/** Customer or seller cancels an active reservation — releases reserved stock back to store */
export function cancelReservation(s: State, reservationId: string): State {
  const res = s.reservations.find((r) => r.id === reservationId);
  if (!res || (res.status !== 'pending' && res.status !== 'ready')) return s;

  const qtyMap = new Map(res.items.map((i) => [i.productId, i.qty]));
  const products = s.products.map((p) => {
    const q = qtyMap.get(p.id);
    return q ? { ...p, reservedQty: Math.max(0, p.reservedQty - q) } : p;
  });

  return {
    ...s,
    products,
    reservations: s.reservations.map((r) =>
      r.id === reservationId
        ? { ...r, status: 'cancelled', paymentStatus: r.paymentStatus === 'paid' ? 'refunded' : r.paymentStatus }
        : r,
    ),
  };
}

/** Customer running late extends pickup deadline once by +30 minutes */
export function extendReservation(s: State, reservationId: string): State {
  const res = s.reservations.find((r) => r.id === reservationId);
  if (!res || (res.status !== 'pending' && res.status !== 'ready')) return s;
  if (res.extended) throw new Error('Bron muddatini faqat bir marta uzaytirish mumkin');

  const nextExpires = new Date(new Date(res.expiresAt).getTime() + 30 * 60_000).toISOString();
  return {
    ...s,
    reservations: s.reservations.map((r) =>
      r.id === reservationId ? { ...r, expiresAt: nextExpires, extended: true } : r,
    ),
  };
}

/** Customer pays online in-app before or during self-pickup */
export function payReservationOnline(s: State, reservationId: string): State {
  return {
    ...s,
    reservations: s.reservations.map((r) =>
      r.id === reservationId && (r.status === 'pending' || r.status === 'ready')
        ? { ...r, paymentMethod: 'online', paymentStatus: 'paid' }
        : r,
    ),
  };
}

/** Edge case: Auto-expire overdue reservations when customer doesn't show up */
export function expireOverdueReservations(s: State, now = new Date()): State {
  const overdue = s.reservations.filter(
    (r) => (r.status === 'pending' || r.status === 'ready') && new Date(r.expiresAt).getTime() <= now.getTime(),
  );
  if (!overdue.length) return s;

  const releaseMap = new Map<string, number>();
  let unpaidNoShows = 0;
  for (const r of overdue) {
    if (r.paymentStatus === 'unpaid') unpaidNoShows += 1;
    for (const it of r.items) {
      releaseMap.set(it.productId, (releaseMap.get(it.productId) ?? 0) + it.qty);
    }
  }

  const overdueIds = new Set(overdue.map((r) => r.id));
  return {
    ...s,
    noShowCount: s.noShowCount + unpaidNoShows,
    products: s.products.map((p) => {
      const rel = releaseMap.get(p.id);
      return rel ? { ...p, reservedQty: Math.max(0, p.reservedQty - rel) } : p;
    }),
    reservations: s.reservations.map((r) =>
      overdueIds.has(r.id)
        ? { ...r, status: 'expired', paymentStatus: r.paymentStatus === 'paid' ? 'refunded' : r.paymentStatus }
        : r,
    ),
  };
}

/** Quick reserve directly from a Promo card (creates or matches product inventory) */
export function reservePromo(
  s: State,
  promoId: string,
  input: Omit<CreateReservationInput, 'storeId' | 'items'> & { qty: number },
  now = new Date(),
): [State, Reservation] {
  const promo = s.promos.find((p) => p.id === promoId);
  if (!promo || promo.pausedBySub) throw new Error('Aksiya topilmadi yoki to\'xtatilgan');
  if (new Date(promo.endsAt).getTime() <= now.getTime()) throw new Error('Aksiya muddati tugagan');
  if (input.qty <= 0 || promo.qty < input.qty) throw new Error(`Aksiyada faqat ${promo.qty} dona qolgan`);

  // Find matching product or create one on the fly so stock & reservation work uniformly
  let working = s;
  let product = working.products.find(
    (p) => p.storeId === promo.storeId && p.name.toLowerCase() === promo.product.toLowerCase() && p.status === 'active',
  );
  if (!product) {
    product = {
      id: `prd_p_${promo.id}`,
      storeId: promo.storeId,
      name: promo.product,
      category: promo.tag,
      price: promo.oldPrice,
      salePrice: promo.newPrice,
      saleEndsAt: promo.endsAt,
      stockQty: promo.qty,
      reservedQty: 0,
      unit: 'dona',
      tone: tones[working.products.length % tones.length],
      marketPlus: promo.marketPlus,
      billingSource: promo.billingSource ?? 'standard',
      status: 'active',
      createdAt: now.toISOString(),
    };
    working = { ...working, products: [product, ...working.products] };
  }

  const [next, res] = createReservation(
    working,
    {
      storeId: promo.storeId,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      pickupSlot: input.pickupSlot,
      note: input.note,
      paymentMethod: input.paymentMethod,
      items: [{ productId: product.id, qty: input.qty }],
    },
    now,
  );

  return [
    {
      ...next,
      promos: next.promos.map((p) => (p.id === promo.id ? { ...p, qty: Math.max(0, p.qty - input.qty) } : p)),
    },
    res,
  ];
}

export const DAILY_LIMIT = 5;
/** Per user: one report per store and DAILY_LIMIT reports per day */
export function canReport(log: { storeId: string; at: number }[], storeId: string, now = Date.now()): { ok: true } | { ok: false; reason: string } {
  const today = log.filter((l) => now - l.at < 86_400_000);
  if (today.some((l) => l.storeId === storeId)) return { ok: false, reason: "Bu do'kon haqida bugun xabar bergansiz. Ertaga qayta urinib ko'ring." };
  if (today.length >= DAILY_LIMIT) return { ok: false, reason: `Kunlik limit: ${DAILY_LIMIT} ta shikoyat.` };
  return { ok: true };
}

const safe = <T,>(fn: () => T, fallback: T): T => {
  try {
    return fn();
  } catch {
    return fallback;
  }
};

// drop data from older versions
safe(
  () => ['sesreport-demo-v1', 'sesreport-demo-v2', 'sesreport-demo-v3', 'sesreport-report-log', 'sesreport-report-log-v3'].forEach((k) => localStorage.removeItem(k)),
  undefined,
);

let state: State = safe(() => {
  const raw = localStorage.getItem(KEY);
  if (!raw) return seed();
  const parsed = JSON.parse(raw) as Partial<State>;
  if (!Array.isArray(parsed.products) || !Array.isArray(parsed.reservations)) return seed();
  return { ...seed(), ...parsed };
}, seed());

const listeners = new Set<() => void>();

function commit(next: State) {
  state = next;
  safe(() => localStorage.setItem(KEY, JSON.stringify(state)), undefined);
  listeners.forEach((l) => l());
}

export const db = {
  get: () => state,
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  setStatus: (id: string, st: ReportStatus, reason?: string) => commit(setStatus(state, id, st, reason)),
  addReport: (d: NewReport) => {
    commit(addReport(state, d));
    return state.reports[0];
  },
  reply: (id: string, text: string) => commit(replyTo(state, id, text)),
  addPromo: (p: Omit<Promo, 'id'>, opts?: PromoOptions) => commit(addPromo(state, p, new Date(), opts)),
  removePromo: (id: string) => commit(removePromo(state, id)),
  addStore: (d: NewStore) => {
    const [next, id] = addStore(state, d);
    commit(next);
    return id;
  },
  mergeStores: (extra: Store[]) => {
    const next = mergeStores(state, extra);
    if (next !== state) commit(next);
  },
  // Click & Collect + Subscriptions + MarketPlus
  subscribeStore: (storeId: string) => commit(subscribeStore(state, storeId)),
  expireSubscription: (storeId: string) => commit(expireSubscription(state, storeId)),
  addProduct: (d: NewProductInput, opts?: AddProductOptions) => {
    commit(addProduct(state, d, opts));
    return state.products[0];
  },
  adjustProductStock: (productId: string, delta: number) => commit(adjustProductStock(state, productId, delta)),
  toggleProductMarketPlus: (productId: string) => commit(toggleProductMarketPlus(state, productId)),
  removeProduct: (productId: string) => commit(removeProduct(state, productId)),
  addToCart: (productId: string, delta = 1) => commit(addToCart(state, productId, delta)),
  setCartItemQty: (productId: string, qty: number) => commit(setCartItemQty(state, productId, qty)),
  clearStoreCart: (storeId?: string) => commit(clearStoreCart(state, storeId)),
  createReservation: (input: CreateReservationInput) => {
    const [next, res] = createReservation(state, input);
    commit(next);
    return res;
  },
  reservePromo: (promoId: string, input: Omit<CreateReservationInput, 'storeId' | 'items'> & { qty: number }) => {
    const [next, res] = reservePromo(state, promoId, input);
    commit(next);
    return res;
  },
  markReservationReady: (id: string) => commit(markReservationReady(state, id)),
  completeReservation: (id: string, pinCode?: string) => commit(completeReservation(state, id, pinCode)),
  cancelReservation: (id: string) => commit(cancelReservation(state, id)),
  extendReservation: (id: string) => commit(extendReservation(state, id)),
  payReservationOnline: (id: string) => commit(payReservationOnline(state, id)),
  expireOverdueReservations: () => {
    const next = expireOverdueReservations(state);
    if (next !== state) commit(next);
  },
  reset: () => {
    safe(() => localStorage.removeItem(LOG_KEY), undefined);
    commit(seed());
  },
  reportLog: (): { storeId: string; at: number }[] => safe(() => JSON.parse(localStorage.getItem(LOG_KEY) || '[]'), []),
  logReport: (storeId: string) =>
    safe(() => localStorage.setItem(LOG_KEY, JSON.stringify([...db.reportLog(), { storeId, at: Date.now() }])), undefined),
};

// sync across tabs
if (typeof window !== 'undefined')
  window.addEventListener('storage', (e) => {
    if (e.key === KEY && e.newValue) {
      state = JSON.parse(e.newValue);
      listeners.forEach((l) => l());
    }
  });

export const useDB = () => useSyncExternalStore(db.subscribe, db.get, db.get);
