import { describe, expect, it } from 'vitest';
import { daysBetween, fmtKm, gradeOf, haversineKm, money } from '../lib/util';

describe('util', () => {
  it('daraja chegaralari', () => {
    expect([100, 85, 84, 70, 69, 50, 49, 0].map(gradeOf)).toEqual(['A', 'A', 'B', 'B', 'C', 'C', 'D', 'D']);
  });
  it('masofa', () => {
    const km = haversineKm([41.3111, 69.2797], [39.6547, 66.9758]);
    expect(km).toBeGreaterThan(260);
    expect(km).toBeLessThan(272);
    expect(fmtKm(0.23)).toBe('230 m');
    expect(fmtKm(3.456)).toBe('3.5 km');
  });
  it('sana farqi va pul formati', () => {
    expect(daysBetween('2026-12-01', '2026-12-15')).toBe(14);
    expect(money(28000).replace(/\s/g, ' ')).toBe("28 000 so'm");
  });
});
