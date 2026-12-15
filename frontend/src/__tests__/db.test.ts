import { describe, expect, it } from 'vitest';
import { addPromo, addReport, canReport, DAILY_LIMIT, penaltyFor, PROMO_BONUS, removePromo, replyTo, REPLY_BONUS, seed, setStatus } from '../api/db';

const store = (s: ReturnType<typeof seed>, id: string) => s.stores.find((x) => x.id === id)!;

describe('ishonch balli', () => {
  it('jarima muddatga qarab 5…15 oralig\'ida', () => {
    expect(penaltyFor(0)).toBe(5);
    expect(penaltyFor(-3)).toBe(5);
    expect(penaltyFor(14)).toBe(7);
    expect(penaltyFor(400)).toBe(15);
  });

  it('tasdiqlash ballni tushiradi, qaytarish tiklaydi', () => {
    const s0 = seed();
    const r = s0.reports.find((x) => x.status === 'pending')!;
    const before = store(s0, r.storeId);
    const s1 = setStatus(s0, r.id, 'verified');
    const after = store(s1, r.storeId);
    expect(after.trust).toBeLessThan(before.trust);
    expect(after.reportsVerified).toBe(before.reportsVerified + 1);
    const s2 = setStatus(s1, r.id, 'pending');
    expect(store(s2, r.storeId).trust).toBe(before.trust);
    expect(store(s2, r.storeId).reportsVerified).toBe(before.reportsVerified);
  });

  it('rad etish ballga ta\'sir qilmaydi va sababni saqlaydi', () => {
    const s0 = seed();
    const r = s0.reports.find((x) => x.status === 'pending')!;
    const s1 = setStatus(s0, r.id, 'rejected', 'Rasm aniq emas');
    expect(store(s1, r.storeId).trust).toBe(store(s0, r.storeId).trust);
    expect(s1.reports.find((x) => x.id === r.id)!.rejectReason).toBe('Rasm aniq emas');
  });

  it('ball 0 dan pastga tushmaydi', () => {
    let s = seed();
    s = { ...s, stores: s.stores.map((x) => (x.id === 's7' ? { ...x, trust: 3 } : x)) };
    const r = s.reports.find((x) => x.storeId === 's7' && x.status !== 'verified') ?? s.reports.find((x) => x.storeId === 's7')!;
    s = setStatus(setStatus(s, r.id, 'pending'), r.id, 'verified');
    expect(store(s, 's7').trust).toBeGreaterThanOrEqual(0);
  });

  it('birinchi javob bonus beradi, tahrir — yo\'q', () => {
    const s0 = seed();
    const r = s0.reports[0];
    const s1 = replyTo(s0, r.id, 'Olib tashlandi');
    expect(store(s1, r.storeId).trust).toBe(Math.min(100, store(s0, r.storeId).trust + REPLY_BONUS));
    const s2 = replyTo(s1, r.id, 'Tahrir');
    expect(store(s2, r.storeId).trust).toBe(store(s1, r.storeId).trust);
    expect(replyTo(s2, r.id, '   ')).toBe(s2);
  });
});

describe('shikoyat va aksiya', () => {
  it('yangi shikoyat tekshiruv navbatiga tushadi', () => {
    const s0 = seed();
    const s1 = addReport(s0, { storeId: 's1', product: 'Kefir', category: 'Sut', expiredOn: '2026-12-01', note: '', author: 'Test', source: 'web' });
    expect(s1.reports[0].status).toBe('pending');
    expect(s1.reports).toHaveLength(s0.reports.length + 1);
    expect(store(s1, 's1').reportsTotal).toBe(store(s0, 's1').reportsTotal + 1);
  });

  it('aksiya narxi eski narxdan past bo\'lishi shart', () => {
    const s0 = seed();
    const p = { storeId: 's2', product: 'Sut', oldPrice: 10000, newPrice: 8000, bestBefore: '2026-12-20', endsAt: new Date().toISOString(), qty: 3, tag: 'Muddati yaqin' };
    const s1 = addPromo(s0, p);
    expect(s1.promos).toHaveLength(s0.promos.length + 1);
    expect(store(s1, 's2').trust).toBe(store(s0, 's2').trust + PROMO_BONUS);
    expect(() => addPromo(s0, { ...p, newPrice: 12000 })).toThrow();
    expect(removePromo(s1, s1.promos[0].id).promos).toHaveLength(s0.promos.length);
  });
});

describe('antispam', () => {
  const now = 10_000_000_000;
  it('bir do\'konga kuniga bitta', () => {
    expect(canReport([], 's1', now).ok).toBe(true);
    expect(canReport([{ storeId: 's1', at: now - 1000 }], 's1', now).ok).toBe(false);
    expect(canReport([{ storeId: 's1', at: now - 90_000_000 }], 's1', now).ok).toBe(true);
  });
  it('kunlik umumiy limit', () => {
    const log = Array.from({ length: DAILY_LIMIT }, (_, i) => ({ storeId: `x${i}`, at: now - 1000 }));
    expect(canReport(log, 's1', now).ok).toBe(false);
  });
});

import { addStore, mergeStores } from '../api/db';
import { overdueDays } from '../lib/util';

describe('yangi do\'kon va muddat', () => {
  it('jonli lokatsiya bilan yangi do\'kon qo\'shiladi', () => {
    const s0 = seed();
    const [s1, id] = addStore(s0, { name: '  Hamid aka  ', address: '', lat: 39.77, lng: 64.42, kind: 'minimarket' }, new Date(1));
    const st = s1.stores.find((x) => x.id === id)!;
    expect(st.name).toBe('Hamid aka');
    expect(st.custom).toBe(true);
    expect([st.lat, st.lng]).toEqual([39.77, 64.42]);
    expect(() => addStore(s0, { name: 'A', address: '', lat: 1, lng: 1, kind: 'minimarket' })).toThrow();
    expect(() => addStore(s0, { name: 'Yangi', address: '', lat: NaN, lng: 1, kind: 'minimarket' })).toThrow();
  });

  it('botdan kelgan do\'konlar takrorlanmaydi', () => {
    const s0 = seed();
    const extra = { ...s0.stores[0], id: 'u1', custom: true };
    const s1 = mergeStores(s0, [extra, s0.stores[1]]);
    expect(s1.stores).toHaveLength(s0.stores.length + 1);
    expect(mergeStores(s1, [extra])).toBe(s1);
  });

  it('muddat bugungi sanadan avtomatik hisoblanadi', () => {
    const today = new Date(2026, 11, 15, 14, 30);
    expect(overdueDays('2026-12-03', today)).toBe(12);
    expect(overdueDays('2026-12-15', today)).toBe(0);
    expect(overdueDays('2026-12-20', today)).toBeLessThan(0);
  });

  it('demo do\'konlar Buxoroda', () => {
    for (const s of seed().stores) {
      expect(Math.abs(s.lat - 39.7676)).toBeLessThan(0.05);
      expect(Math.abs(s.lng - 64.4231)).toBeLessThan(0.05);
    }
  });
});
