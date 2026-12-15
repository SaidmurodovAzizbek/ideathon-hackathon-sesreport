// Ma'lumot qatlami. Hozir — brauzerdagi demo baza (db.ts). 2-bosqichda FastAPI ga ulanadi,
// komponentlar esa `useDB` / `db.*` orqali ishlashda davom etadi.
export * from './types';
export { db, useDB, canReport } from './db';
import { useDB } from './db';

export const useStore = (id?: string) => {
  const { stores } = useDB();
  return stores.find((s) => s.id === id);
};

export const sortByDate = <T extends { reportedAt: string }>(l: T[]) => [...l].sort((a, b) => b.reportedAt.localeCompare(a.reportedAt));
