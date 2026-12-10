/*
 * Back-of-the-envelope estimation: the textbook numbers, the split by kind, sizing with the engine's capacities.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_ESTIMATE, ESTIMATE_PRESETS, estimate, readEstimate, fmtBits, fmtBytes, fmtCount, type EstimateInput } from '@/core';

const only = (p: Partial<EstimateInput>): EstimateInput => ({
  ...DEFAULT_ESTIMATE, readsPerUser: 0, writesPerUser: 0, uploadsPerUser: 0, staticPerRead: 0, ...p,
});
const need = (e: ReturnType<typeof estimate>, type: string) => e.sizing.find((r) => r.type === type)!.need;

describe('estimate', () => {
  it('1M requests a day is about 12 a second (the usual rule of thumb)', () => {
    const e = estimate(only({ dau: 1_000_000, readsPerUser: 1 }));
    expect(e.avgTotal).toBeCloseTo(11.57, 1);
  });

  it('matches the reference calculator: 1M DAU × 10 actions, x3 peak → 116 avg, 348 peak', () => {
    const e = estimate(only({ dau: 1_000_000, readsPerUser: 10, peak: 3 }));
    expect(Math.round(e.avgTotal)).toBe(116);
    expect(Math.round(e.peakTotal)).toBe(347); // 115.7 × 3
  });

  it('splits by kind: static files come from the pages, only writes and uploads are stored', () => {
    const e = estimate(only({ dau: 100_000, readsPerUser: 20, writesPerUser: 2, uploadsPerUser: 0.1, staticPerRead: 2, writeKB: 1, uploadMB: 5, years: 1, replication: 3 }));
    expect(e.perDay.static).toBe(4_000_000);
    expect(e.readWrite).toBe(10);
    expect(e.storage.dbPerDay).toBe(200_000 * 1000); // 200K writes × 1 KB = 200 MB
    expect(e.storage.filesPerDay).toBe(10_000 * 5_000_000); // 10K uploads × 5 MB = 50 GB
    expect(e.storage.total).toBe(365 * (200e6 * 3 + 50e9));
  });

  it('sizes with the engine capacities at the target: App 120/s at 70% → 84/s each', () => {
    // 100 reads/s at the peak, nothing else
    const e = estimate(only({ dau: 86_400 * 50, readsPerUser: 1, peak: 2, target: 0.7 }));
    expect(need(e, 'app')).toBe(Math.ceil(100 / 84));
    expect(need(e, 'cache')).toBe(1);
    expect(need(e, 'replica')).toBe(1); // 20 misses/s
    expect(need(e, 'worker')).toBe(0);
  });

  it('flags sharding when the writes alone outgrow one Database', () => {
    expect(estimate(only({ dau: 86_400 * 10, writesPerUser: 1 })).needsSharding).toBe(false); // 20/s × 2 = 40 units
    expect(estimate(only({ dau: 86_400 * 60, writesPerUser: 1 })).needsSharding).toBe(true); // 120/s × 2 = 240 > 105
  });

  it('workers come from the uploads: 20 uploads/s, 15 each at 70% → 2', () => {
    const e = estimate(only({ dau: 86_400 * 10, uploadsPerUser: 1, peak: 2 }));
    expect(need(e, 'worker')).toBe(2);
  });

  it('never breaks on a half-typed field', () => {
    const e = estimate({ ...DEFAULT_ESTIMATE, dau: NaN, peak: 0, target: -1 });
    expect(e.avgTotal).toBe(0);
    expect(e.input.peak).toBe(1);
    expect(e.sizing.every((r) => r.need === 0)).toBe(true);
  });

  it('every preset gives numbers the game can simulate (under 2K req/s at the peak)', () => {
    for (const p of ESTIMATE_PRESETS) expect(estimate({ ...DEFAULT_ESTIMATE, ...p.input }).peakTotal).toBeLessThan(2000);
  });

  it('formats like a person would say it', () => {
    expect(fmtBytes(3_400_000_000_000)).toBe('3.4 TB');
    expect(fmtBytes(200_000_000)).toBe('200 MB');
    expect(fmtBits(2_700_000)).toBe('2.7 Mbps');
    expect(fmtCount(10_000_000)).toBe('10M');
    expect(fmtCount(1_500)).toBe('1.5K');
    expect(fmtCount(0.42)).toBe('0.4');
  });
});

describe('estimate ↔ simulation', () => {
  it('the design the estimate describes holds its own load in the engine (social preset)', async () => {
    const { analyze, simGraph } = await import('@/core');
    const e = estimate({ ...DEFAULT_ESTIMATE, ...ESTIMATE_PRESETS.find((p) => p.id === 'social')!.input });
    const n = (type: string) => e.sizing.find((r) => r.type === type)!.need;
    const apps = Array.from({ length: n('app') }, (_, i) => 'a' + i);
    const node = (id: string, type: string) => ({ id, type });
    const edge = (from: string, to: string) => ({ from, to });
    const G = simGraph({
      nodes: [node('client', 'client'), node('cdn', 'cdn'), node('s', 'storage'), node('lb', 'lb'), ...apps.map((a) => node(a, 'app')), node('c', 'cache'), node('d', 'db'), node('r', 'replica'), node('q', 'queue'), node('w', 'worker')],
      edges: [edge('client', 'cdn'), edge('cdn', 's'), edge('client', 'lb'), ...apps.flatMap((a) => [edge('lb', a), edge(a, 'c'), edge(a, 'd'), edge(a, 'r'), edge(a, 'q')]), edge('d', 'r'), edge('q', 'w'), edge('w', 's')],
      traffic: e.avg, farMs: 0,
    });
    const an = analyze(G, { mult: e.input.peak });
    expect(an.success).toBeGreaterThanOrEqual(0.99);
    expect(an.maxUtil).toBeLessThanOrEqual(e.input.target + 0.01); // nothing above the planned utilization
  });

  describe('the math behind each number (A1)', () => {
    const e = estimate(only({ dau: 100_000, readsPerUser: 20, writesPerUser: 2, uploadsPerUser: 0.1, staticPerRead: 2, writeKB: 1, readKB: 10, staticKB: 200, uploadMB: 5, years: 1, replication: 3, peak: 2, target: 0.7 }));

    it('every formula ends in the number the tab shows', () => {
      expect(e.math.avg.endsWith('= ' + fmtCount(e.avgTotal) + '/s')).toBe(true);
      expect(e.math.peak.endsWith('= ' + fmtCount(e.peakTotal) + '/s')).toBe(true);
      expect(e.math.dbPerDay.endsWith('= ' + fmtBytes(e.storage.dbPerDay))).toBe(true);
      expect(e.math.filesPerDay.endsWith('= ' + fmtBytes(e.storage.filesPerDay))).toBe(true);
      expect(e.math.storageTotal.endsWith('= ' + fmtBytes(e.storage.total))).toBe(true);
      expect(e.math.cacheBytes.endsWith('= ' + fmtBytes(e.cacheBytes))).toBe(true);
      expect(e.math.bwOut.endsWith('= ' + fmtBits(e.bandwidth.out))).toBe(true);
      expect(e.math.bwIn.endsWith('= ' + fmtBits(e.bandwidth.in))).toBe(true);
      expect(e.math.readWrite.endsWith('= ' + fmtCount(e.readWrite))).toBe(true);
      for (const t of ['read', 'write', 'static', 'upload'] as const) expect(e.math.kinds[t].endsWith('= ' + fmtCount(e.avg[t]) + '/s')).toBe(true);
      for (const r of e.sizing) expect(r.calc.endsWith('→ ' + r.need)).toBe(true);
    });

    it('spells out the steps with the inputs as typed', () => {
      expect(e.math.kinds.read).toBe('100K users × 20 = 2M/day ÷ 86,400 = 23/s');
      expect(e.math.kinds.static).toBe('2M reads × 2 = 4M/day ÷ 86,400 = 46/s');
      expect(e.math.avg).toBe('6.2M req/day ÷ 86,400 = 72/s');
      expect(e.math.storageTotal).toBe('365 days × (200 MB × 3 copies + 50 GB) = 18.5 TB');
      expect(need(e, 'replica')).toBe(1);
      expect(e.sizing.find((r) => r.type === 'replica')!.calc).toBe('peak reads 46 × 20% miss = 9.3/s ÷ (150 × 70%) → 1');
      expect(e.sizing.find((r) => r.type === 'db')!.calc).toBe('peak writes 4.6 × 2 = 9.3/s ÷ (150 × 70%) → 1');
    });

    it('keeps small inputs exact (0.05 writes a user is not rounded to 0.1)', () => {
      expect(estimate(only({ dau: 5_000, writesPerUser: 0.05 })).math.kinds.write.startsWith('5K users × 0.05 =')).toBe(true);
    });

    it('says nothing about reads ÷ writes when nothing is written', () => {
      expect(estimate(only({ dau: 1000, readsPerUser: 5 })).math.readWrite).toBe('');
    });
  });

  describe('readEstimate: each board keeps its own numbers (A2)', () => {
    it('opens a board saved before A2 with the defaults', () => {
      expect(readEstimate(undefined)).toEqual(DEFAULT_ESTIMATE);
      expect(readEstimate(null)).toEqual(DEFAULT_ESTIMATE);
      expect(readEstimate('nope')).toEqual(DEFAULT_ESTIMATE);
    });
    it('keeps what was saved and fills the rest', () => {
      expect(readEstimate({ dau: 5000, peak: 3 })).toEqual({ ...DEFAULT_ESTIMATE, dau: 5000, peak: 3 });
    });
    it('drops broken or unknown fields', () => {
      const e = readEstimate({ dau: 'many', peak: null, readKB: Infinity, extra: 1 }) as unknown as Record<string, unknown>;
      expect(e).toEqual(DEFAULT_ESTIMATE);
      expect('extra' in e).toBe(false);
    });
  });
});
