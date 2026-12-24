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


import {
  addProduct,
  addToCart,
  availableStock,
  cancelReservation,
  completeReservation,
  createReservation,
  effectivePrice,
  expireOverdueReservations,
  expireSubscription,
  extendReservation,
  FREE_PRODUCT_LIMIT,
  hasActiveSubscription,
  markReservationReady,
  MAX_NO_SHOWS,
  subscribeStore,
} from '../api/db';

describe('Click & Collect, Monetizatsiya (Obuna vs Pay-per-post) va Edge Cases', () => {
  it('obunasiz do\'kon bepul limitgacha oddiy tovar qo\'sha oladi, 50% aksiya uchun bir martalik to\'lov talab qiladi', () => {
    let s = seed();
    // s2 has no subscription and 0 initial products
    expect(hasActiveSubscription(s, 's2')).toBe(false);

    // 50% discount without payPerPostPaid throws
    expect(() =>
      addProduct(s, { storeId: 's2', name: 'Aksiya Sut', category: 'Sut', price: 20000, salePrice: 10000, stockQty: 10, unit: 'dona' }),
    ).toThrow();

    // 50% discount WITH payPerPostPaid succeeds
    s = addProduct(
      s,
      { storeId: 's2', name: 'Aksiya Sut', category: 'Sut', price: 20000, salePrice: 10000, stockQty: 10, unit: 'dona', marketPlus: true },
      { payPerPostPaid: true },
    );
    expect(s.products[0].billingSource).toBe('pay_per_post');
    expect(s.products[0].marketPlus).toBe(true);

    // Fill remaining free limit up to FREE_PRODUCT_LIMIT
    for (let i = 1; i < FREE_PRODUCT_LIMIT; i++) {
      s = addProduct(s, { storeId: 's2', name: `Tovar ${i}`, category: 'Oziq-ovqat', price: 15000, stockQty: 5, unit: 'dona' });
    }
    expect(() =>
      addProduct(s, { storeId: 's2', name: 'Limitdan oshiq', category: 'Oziq-ovqat', price: 15000, stockQty: 5, unit: 'dona' }),
    ).toThrow();

    // Activating monthly subscription lifts limit and allows free 50% discounts
    s = subscribeStore(s, 's2');
    expect(hasActiveSubscription(s, 's2')).toBe(true);
    s = addProduct(s, { storeId: 's2', name: 'Bepul 50% Non', category: 'Non', price: 8000, salePrice: 4000, stockQty: 20, unit: 'dona' });
    expect(s.products[0].billingSource).toBe('subscription');
  });

  it('obuna muddati bitganda limitdan ortiq tovarlar pauzaga tushadi va bepul 50% aksiyalar odatiy narxga qaytadi, pay-per-post esa saqlanadi', () => {
    let s = subscribeStore(seed(), 's2');
    // 1 pay-per-post product created earlier or simulated, plus 6 subscription products (one with 50% discount)
    for (let i = 0; i < FREE_PRODUCT_LIMIT + 2; i++) {
      s = addProduct(
        s,
        {
          storeId: 's2',
          name: `Sub Tovar ${i}`,
          category: 'Oziq-ovqat',
          price: 20000,
          salePrice: i === 0 ? 10000 : undefined,
          stockQty: 10,
          unit: 'dona',
        },
        undefined,
        new Date(1000 + i),
      );
    }
    const expired = expireSubscription(s, 's2');
    expect(hasActiveSubscription(expired, 's2')).toBe(false);
    const s2Products = expired.products.filter((p) => p.storeId === 's2');
    expect(s2Products.filter((p) => p.status === 'active')).toHaveLength(FREE_PRODUCT_LIMIT);
    expect(s2Products.filter((p) => p.status === 'paused_limit')).toHaveLength(2);
    // Subscription-free 50% sale reverted to standard base price
    const reverted = s2Products.find((p) => p.name === 'Sub Tovar 0')!;
    expect(reverted.salePrice).toBeUndefined();
  });

  it('xaridor savat yig\'ib bron qilganda qoldiq band bo\'ladi, PIN bilan topshirilganda asosiy qoldiqdan ayiriladi', () => {
    const now = new Date('2026-12-23T14:00:00Z');
    let s = seed();
    const p = s.products.find((x) => x.id === 'prd4')!; // stockQty: 20, reservedQty: 0
    s = addToCart(s, p.id, 3);
    expect(s.cart.find((c) => c.productId === p.id)?.qty).toBe(3);

    const [s1, res] = createReservation(
      s,
      {
        storeId: p.storeId,
        customerName: 'Sherzod',
        customerPhone: '+998901112233',
        pickupSlot: '17:00',
        note: '17:00 da kiraman',
        paymentMethod: 'at_pickup',
      },
      now,
    );
    const afterReserve = s1.products.find((x) => x.id === p.id)!;
    expect(afterReserve.reservedQty).toBe(3);
    expect(availableStock(afterReserve)).toBe(17);
    expect(s1.cart.filter((c) => c.storeId === p.storeId)).toHaveLength(0);

    const s2 = markReservationReady(s1, res.id);
    expect(s2.reservations.find((r) => r.id === res.id)?.status).toBe('ready');

    // Wrong PIN throws
    expect(() => completeReservation(s2, res.id, '0000')).toThrow();

    // Right PIN completes and deducts physical stock
    const s3 = completeReservation(s2, res.id, res.code);
    const afterComplete = s3.products.find((x) => x.id === p.id)!;
    expect(afterComplete.stockQty).toBe(17);
    expect(afterComplete.reservedQty).toBe(0);
    expect(s3.reservations.find((r) => r.id === res.id)?.status).toBe('completed');
    expect(s3.reservations.find((r) => r.id === res.id)?.paymentStatus).toBe('paid');
  });

  it('xaridor bron qilib kelmasa (no-show), bron muddati tugab qoldiq rastaga qaytadi va 3 marta kelmagach oldindan to\'lov talab qilinadi', () => {
    const t0 = new Date('2026-12-23T12:00:00Z');
    const s = seed();
    const p = s.products.find((x) => x.id === 'prd4')!;

    const [s1, res] = createReservation(
      s,
      {
        storeId: p.storeId,
        customerName: 'Kechikuvchi',
        customerPhone: '+998901234567',
        pickupSlot: '13:00',
        paymentMethod: 'at_pickup',
        items: [{ productId: p.id, qty: 4 }],
      },
      t0,
    );
    expect(s1.products.find((x) => x.id === p.id)!.reservedQty).toBe(4);

    // Extend once (+30m) works, second time throws
    const sExt = extendReservation(s1, res.id);
    expect(() => extendReservation(sExt, res.id)).toThrow();

    // After deadline passes, auto-expire releases reservedQty back to 0
    const afterExpiryTime = new Date(new Date(sExt.reservations[0].expiresAt).getTime() + 60_000);
    const s2 = expireOverdueReservations(sExt, afterExpiryTime);
    expect(s2.reservations.find((r) => r.id === res.id)?.status).toBe('expired');
    expect(s2.products.find((x) => x.id === p.id)!.reservedQty).toBe(0);
    expect(s2.noShowCount).toBeGreaterThanOrEqual(1);

    // Simulate reaching MAX_NO_SHOWS -> at_pickup blocked, online allowed
    const abused = { ...s2, noShowCount: MAX_NO_SHOWS };
    expect(() =>
      createReservation(abused, {
        storeId: p.storeId,
        customerName: 'Kechikuvchi',
        customerPhone: '+998901234567',
        pickupSlot: '18:00',
        paymentMethod: 'at_pickup',
        items: [{ productId: p.id, qty: 1 }],
      }),
    ).toThrow();

    const [sPaid, paidRes] = createReservation(abused, {
      storeId: p.storeId,
      customerName: 'Kechikuvchi',
      customerPhone: '+998901234567',
      pickupSlot: '18:00',
      paymentMethod: 'online',
      items: [{ productId: p.id, qty: 1 }],
    });
    expect(paidRes.paymentStatus).toBe('paid');
    const sCancelled = cancelReservation(sPaid, paidRes.id);
    expect(sCancelled.reservations[0].paymentStatus).toBe('refunded');
  });

  it('aksiya vaqti tugaganda mahsulot narxi avtomatik asosiy narxga qaytadi, ammo oldin olingan bronda eski aksiya narxi saqlanadi', () => {
    const t0 = new Date('2026-12-23T10:00:00Z');
    const s = addProduct(
      subscribeStore(seed(), 's2'),
      { storeId: 's2', name: 'Tezkor Aksiya', category: 'Sut', price: 30000, salePrice: 15000, saleHours: 2, stockQty: 5, unit: 'dona' },
      undefined,
      t0,
    );
    const prd = s.products[0];
    expect(effectivePrice(prd, t0)).toBe(15000);

    // Reserve during active 50% promo
    const [, res] = createReservation(
      s,
      {
        storeId: 's2',
        customerName: 'Halol Xaridor',
        customerPhone: '+998909998877',
        pickupSlot: '16:00',
        paymentMethod: 'at_pickup',
        items: [{ productId: prd.id, qty: 1 }],
      },
      t0,
    );
    expect(res.items[0].unitPrice).toBe(15000);

    // 3 hours later promo has ended -> catalog shows 30000, locked reservation stays 15000
    const tAfter = new Date(t0.getTime() + 3 * 3_600_000);
    expect(effectivePrice(prd, tAfter)).toBe(30000);
    expect(res.totalAmount).toBe(15000);
  });
});
