export type Grade = 'A' | 'B' | 'C' | 'D';

export interface Store {
  id: string;
  name: string;
  kind: 'supermarket' | 'minimarket' | 'bakery' | 'pharmacy';
  address: string;
  district: string;
  lat: number;
  lng: number;
  trust: number; // 0..100
  trend: number; // so'nggi 30 kundagi o'zgarish
  reportsTotal: number;
  reportsVerified: number;
  openHours: string;
  custom?: boolean; // foydalanuvchi qo'shgan, hali tasdiqlanmagan do'kon
}

export type ReportStatus = 'pending' | 'verified' | 'rejected';

export interface Report {
  id: string;
  storeId: string;
  product: string;
  category: string;
  expiredOn: string; // ISO date
  reportedAt: string; // ISO datetime
  status: ReportStatus;
  source: 'telegram' | 'web';
  note: string;
  author: string;
  photoTone: string; // rasm o'rniga placeholder rangi
  photos?: string[]; // data URL (demo) — [mahsulot, muddat]
  reply?: { text: string; at: string }; // do'kon javobi
  rejectReason?: string;
  lat?: number; // xabar yuborilgan joy (jonli lokatsiya)
  lng?: number;
}

export interface Promo {
  id: string;
  storeId: string;
  product: string;
  oldPrice: number;
  newPrice: number;
  bestBefore: string; // ISO date
  endsAt: string; // ISO datetime
  qty: number;
  tag: string;
}
