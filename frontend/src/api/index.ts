export * from './types';
export {
  availableStock,
  canReport,
  db,
  discountPercent,
  effectivePrice,
  FREE_PRODUCT_LIMIT,
  getStoreSubscription,
  GRACE_MINUTES,
  hasActiveSubscription,
  isSaleActive,
  MARKET_PLUS_PRICE,
  MAX_NO_SHOWS,
  PAY_PER_POST_PRICE,
  SUBSCRIPTION_PRICE,
  useDB,
} from './db';
import { useDB } from './db';

export const useStore = (id?: string) => {
  const { stores } = useDB();
  return stores.find((s) => s.id === id);
};

export const sortByDate = <T extends { reportedAt: string }>(l: T[]) => [...l].sort((a, b) => b.reportedAt.localeCompare(a.reportedAt));
