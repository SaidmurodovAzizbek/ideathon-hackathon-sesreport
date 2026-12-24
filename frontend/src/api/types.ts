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
  video?: string; // live-recorded video data URL
  reply?: { text: string; at: string };
  rejectReason?: string;
  lat?: number;
  lng?: number;
}

export type BillingSource = 'standard' | 'subscription' | 'pay_per_post';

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
  marketPlus?: boolean;
  billingSource?: BillingSource;
  pausedBySub?: boolean;
}

export type ProductUnit = 'dona' | 'kg' | 'litr';
export type ProductStatus = 'active' | 'paused_limit';

export interface Product {
  id: string;
  storeId: string;
  name: string;
  category: string;
  price: number;
  salePrice?: number;
  saleEndsAt?: string;
  stockQty: number;
  reservedQty: number;
  unit: ProductUnit;
  image?: string;
  video?: string;
  tone: string;
  marketPlus?: boolean;
  billingSource: BillingSource;
  status: ProductStatus;
  createdAt: string;
}

export interface Subscription {
  storeId: string;
  plan: 'monthly_pro';
  pricePaid: number;
  startedAt: string;
  endsAt: string;
  status: 'active' | 'expired';
}

export interface CartItem {
  productId: string;
  storeId: string;
  qty: number;
}

export interface ReservationItem {
  productId: string;
  name: string;
  qty: number;
  unit: ProductUnit;
  unitPrice: number;
  originalPrice: number;
}

export type ReservationStatus = 'pending' | 'ready' | 'completed' | 'cancelled' | 'expired';
export type PaymentMethod = 'at_pickup' | 'online';
export type PaymentStatus = 'unpaid' | 'paid' | 'refunded';

export interface Reservation {
  id: string;
  code: string;
  storeId: string;
  customerName: string;
  customerPhone: string;
  note: string;
  pickupSlot: string;
  pickupAt: string;
  expiresAt: string;
  extended?: boolean;
  items: ReservationItem[];
  totalAmount: number;
  savedAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: ReservationStatus;
  createdAt: string;
}
