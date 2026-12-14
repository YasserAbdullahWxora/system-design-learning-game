/* C13: availability said as downtime. */
import { describe, expect, it } from 'vitest';
import { downtimeMinutes, fmtDowntime } from '@/core';

describe('downtime', () => {
  it('a month of 99% is about 7 hours, 99.9% about 43 minutes', () => {
    expect(downtimeMinutes(0.99)).toBeCloseTo(432, 5);
    expect(fmtDowntime(0.99)).toBe('7 ساعة');
    expect(fmtDowntime(0.999)).toBe('43 دقيقة');
  });
  it('the edges: nothing fails, everything fails, a day or more', () => {
    expect(fmtDowntime(1)).toBe('أقل من دقيقة');
    expect(fmtDowntime(0)).toBe('الشهر كله');
    expect(fmtDowntime(0.9)).toBe('3 يوم');
  });
  it('a value out of range stays in range', () => {
    expect(downtimeMinutes(1.2)).toBe(0);
    expect(downtimeMinutes(-1)).toBe(43200);
  });
});
