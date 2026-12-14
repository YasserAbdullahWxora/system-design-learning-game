/*
 * D2: the design doc's sections come from the same estimate and requirement results the UI shows.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_ESTIMATE, designDoc, estimate } from '@/core';

const e = estimate(DEFAULT_ESTIMATE);
const reqs = [
  { id: 'success' as const, label: 'نجاح', ok: true, value: '100%', ids: [] },
  { id: 'spof' as const, label: 'SPOF', ok: false, value: '1', fix: 'ضيف Load Balancer تاني', ids: [] },
];
const sim = { traffic: { static: 1, read: 2, write: 3, upload: 0 }, spike: 1.3, success: 1, latencyMs: 90, spof: 1, complexity: 40, bottleneck: null, components: 5, warnings: [{ sev: 'bad' as const, text: 'مشكلة' }, { sev: 'info' as const, text: 'معلومة' }] };

describe('designDoc', () => {
  it('has requirements, simulation, estimate and sizing, with formulas from the estimate', () => {
    const s = designDoc({ requirements: reqs, sim, estimate: e });
    expect(s.map((x) => x.title)).toHaveLength(4);
    const est = s[2].rows.find((r) => r.label === 'المتوسط')!;
    expect(est.formula).toBe(e.math.avg);
    expect(s[0].rows[1]).toMatchObject({ ok: false, note: 'ضيف Load Balancer تاني' });
    expect(s[1].rows.some((r) => r.note === 'مشكلة')).toBe(true);
    expect(s[1].rows.some((r) => r.note === 'معلومة')).toBe(false); // info notes stay out
  });
  it('leaves the simulation out when there is no design to run', () => {
    const s = designDoc({ requirements: [], sim: null, estimate: e });
    expect(s.map((x) => x.title)).not.toContain('نتيجة الـ simulation');
  });
});
