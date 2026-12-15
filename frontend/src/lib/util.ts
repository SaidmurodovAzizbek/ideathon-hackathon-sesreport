import type { Grade } from '../api/types';

export const gradeOf = (score: number): Grade =>
  score >= 85 ? 'A' : score >= 70 ? 'B' : score >= 50 ? 'C' : 'D';

export const gradeLabel: Record<Grade, string> = {
  A: 'Ishonchli',
  B: 'Yaxshi',
  C: "E'tiborli bo'ling",
  D: 'Xavfli',
};

export const gradeColor: Record<Grade, string> = {
  A: 'var(--fresh)',
  B: 'var(--lime)',
  C: 'var(--mustard)',
  D: 'var(--alarm)',
};

export const kindLabel = {
  supermarket: 'Supermarket',
  minimarket: 'Minimarket',
  bakery: 'Nonvoyxona',
  pharmacy: 'Dorixona',
} as const;

export const statusLabel = {
  pending: 'Tekshirilmoqda',
  verified: 'Tasdiqlandi',
  rejected: 'Rad etildi',
} as const;

const months = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];

export const fmtDate = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
};

export const fmtDay = (iso: string) => {
  const d = new Date(iso);
  return `${d.getDate()} ${months[d.getMonth()]}`;
};

export const daysBetween = (fromIso: string, toIso: string) =>
  Math.round((new Date(toIso).getTime() - new Date(fromIso).getTime()) / 86_400_000);

export const timeAgo = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 60) return `${m} daq oldin`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} soat oldin`;
  return `${Math.round(h / 24)} kun oldin`;
};

export const money = (n: number) => n.toLocaleString('ru-RU').replace(/,/g, ' ') + " so'm";

export const haversineKm = (a: [number, number], b: [number, number]) => {
  const R = 6371;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

export const fmtKm = (km: number) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`);

export const localIso = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Days between the expiry date and today (local time) */
export const overdueDays = (expiredOn: string, now = new Date()) =>
  Math.round((new Date(localIso(now) + 'T00:00:00').getTime() - new Date(expiredOn + 'T00:00:00').getTime()) / 86_400_000);
