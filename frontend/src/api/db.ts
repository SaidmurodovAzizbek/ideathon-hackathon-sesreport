// Demo "ma'lumotlar bazasi": backend yo'q, holat brauzerda (localStorage) saqlanadi.
// Admin tasdiqlashi, do'kon javobi, yangi aksiya — hammasi darhol barcha sahifalarda ko'rinadi.
// Backend tayyor bo'lgach shu funksiyalar FastAPI ga so'rov yuboradi.
import { useSyncExternalStore } from 'react';
import { promos as seedPromos, reports as seedReports, stores as seedStores } from './mock';
import type { Promo, Report, ReportStatus, Store } from './types';

export interface State {
  stores: Store[];
  reports: Report[];
  promos: Promo[];
}

// Versiyani oshirish barcha brauzerlarda demo ma'lumotlarni boshlang'ich holatga qaytaradi
const KEY = 'sesreport-demo-v3';
const LOG_KEY = 'sesreport-report-log-v3';

export const seed = (): State => ({
  stores: structuredClone(seedStores),
  reports: structuredClone(seedReports),
  promos: structuredClone(seedPromos),
});

// ───────────── sof funksiyalar (testlanadi) ─────────────

const clamp = (n: number, a = 0, b = 100) => Math.max(a, Math.min(b, n));

/** Tasdiqlangan shikoyat uchun jarima: muddat qancha ko'p o'tgan bo'lsa — shuncha og'ir (5…15) */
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
  // ishonch balini qayta hisoblash
  if (status === 'verified')
    next = patchStore(next, r.storeId, (st) => ({ trust: clamp(st.trust - pen), trend: st.trend - pen, reportsVerified: st.reportsVerified + 1 }));
  if (r.status === 'verified')
    next = patchStore(next, r.storeId, (st) => ({ trust: clamp(st.trust + pen), trend: st.trend + pen, reportsVerified: st.reportsVerified - 1 }));
  return next;
}

export type NewReport = Pick<Report, 'storeId' | 'product' | 'category' | 'expiredOn' | 'note' | 'author' | 'source'> & { photos?: string[]; lat?: number; lng?: number };

export function addReport(s: State, data: NewReport, now = new Date()): State {
  const tones = ['#e8d6b9', '#cfe0d1', '#f0c9b8', '#d8d3ea', '#f3e2a1', '#c9dbe6'];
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

/** Ro'yxatda yo'q do'kon — foydalanuvchi jonli lokatsiya bilan qo'shadi (moderator keyin tasdiqlaydi) */
export function addStore(s: State, d: NewStore, now = new Date()): [State, string] {
  const name = d.name.trim();
  if (name.length < 2) throw new Error("Do'kon nomini yozing");
  if (!Number.isFinite(d.lat) || !Number.isFinite(d.lng)) throw new Error("Do'kon joylashuvi belgilanmagan");
  const id = `n${now.getTime().toString(36)}`;
  const store: Store = {
    id, name, kind: d.kind, address: d.address.trim() || "Manzil ko'rsatilmagan", district: 'Yangi qo\'shilgan',
    lat: d.lat, lng: d.lng, trust: 80, trend: 0, reportsTotal: 0, reportsVerified: 0, openHours: '—', custom: true,
  };
  return [{ ...s, stores: [...s.stores, store] }, id];
}

/** Botda qo'shilgan do'konlarni (Web App uchun) qo'shish — mavjudlari o'zgarmaydi */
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

export function addPromo(s: State, p: Omit<Promo, 'id'>, now = new Date()): State {
  if (p.newPrice <= 0 || p.newPrice >= p.oldPrice) throw new Error('Yangi narx eski narxdan past bo\'lishi kerak');
  const next = { ...s, promos: [{ ...p, id: `p${now.getTime().toString(36)}` }, ...s.promos] };
  return patchStore(next, p.storeId, (st) => ({ trust: clamp(st.trust + PROMO_BONUS), trend: st.trend + PROMO_BONUS }));
}

export function removePromo(s: State, id: string): State {
  return { ...s, promos: s.promos.filter((p) => p.id !== id) };
}

// ───────────── antispam (sayt formasi uchun) ─────────────

export const DAILY_LIMIT = 5;
/** Bir foydalanuvchi: bir do'konga kuniga 1 ta, jami kuniga DAILY_LIMIT ta shikoyat */
export function canReport(log: { storeId: string; at: number }[], storeId: string, now = Date.now()): { ok: true } | { ok: false; reason: string } {
  const today = log.filter((l) => now - l.at < 86_400_000);
  if (today.some((l) => l.storeId === storeId)) return { ok: false, reason: "Bu do'kon haqida bugun xabar bergansiz. Ertaga qayta urinib ko'ring." };
  if (today.length >= DAILY_LIMIT) return { ok: false, reason: `Kunlik limit: ${DAILY_LIMIT} ta shikoyat.` };
  return { ok: true };
}

// ───────────── reaktiv ombor ─────────────

const safe = <T,>(fn: () => T, fallback: T): T => {
  try {
    return fn();
  } catch {
    return fallback;
  }
};

// eski versiyalardagi test ma'lumotlarini tozalash
safe(() => ['sesreport-demo-v1', 'sesreport-demo-v2', 'sesreport-report-log'].forEach((k) => localStorage.removeItem(k)), undefined);

let state: State = safe(() => {
  const raw = localStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as State) : seed();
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
  addPromo: (p: Omit<Promo, 'id'>) => commit(addPromo(state, p)),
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
  reset: () => {
    safe(() => localStorage.removeItem(LOG_KEY), undefined);
    commit(seed());
  },
  reportLog: (): { storeId: string; at: number }[] => safe(() => JSON.parse(localStorage.getItem(LOG_KEY) || '[]'), []),
  logReport: (storeId: string) =>
    safe(() => localStorage.setItem(LOG_KEY, JSON.stringify([...db.reportLog(), { storeId, at: Date.now() }])), undefined),
};

// boshqa tabda o'zgarsa ham yangilansin
if (typeof window !== 'undefined')
  window.addEventListener('storage', (e) => {
    if (e.key === KEY && e.newValue) {
      state = JSON.parse(e.newValue);
      listeners.forEach((l) => l());
    }
  });

export const useDB = () => useSyncExternalStore(db.subscribe, db.get, db.get);
