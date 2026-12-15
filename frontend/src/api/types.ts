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
  trend: number; // change over the last 30 days
  reportsTotal: number;
  reportsVerified: number;
  openHours: string;
  custom?: boolean; // added by a user, not verified yet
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
  photoTone: string; // placeholder colour when there is no photo
  photos?: string[]; // [product, expiry label]
  reply?: { text: string; at: string };
  rejectReason?: string;
  lat?: number;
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
