/* C16: autoscaling: instances follow the load between min and max, a new instance serves only after the warmup, the cost follows. */
import { describe, expect, it } from 'vitest';
import { analyze, evaluate, instancesOf, loseOne, cleanConfig, migrateDesign, type Graph } from '@/core';

const G = (app: object = {}, traffic = { static: 0, read: 400, write: 0, upload: 0 }): Graph => ({
  nodes: [{ id: 'c', type: 'client' }, { id: 'a', type: 'app', ...app }, { id: 'd', type: 'db', instances: 20 }],
  edges: [{ from: 'c', to: 'a' }, { from: 'a', to: 'd' }],
  traffic,
});

describe('C16 autoscale', () => {
  it('without it nothing changes: instances is what runs', () => {
    const a = analyze(G({ instances: 2 }));
    expect(a.instances.a).toBe(2);
    expect(a.instances.d).toBe(20);
  });
  it('asks for the instances that keep it at the target, between min and max', () => {
    // an app handles 500/s? use capacity to be explicit: 100/s per instance, target 50% → 400 req/s needs 8
    const a = analyze(G({ capacity: 100, autoscale: { min: 1, max: 20, target: 0.5, warmup: 30 } }));
    expect(a.instances.a).toBe(8);
    expect(a.util.a).toBeCloseTo(0.5, 5);
    expect(a.success).toBeCloseTo(1, 5);
    const low = analyze(G({ capacity: 100, autoscale: { min: 6, max: 20, target: 0.5, warmup: 30 } }, { static: 0, read: 10, write: 0, upload: 0 }));
    expect(low.instances.a).toBe(6); // never under min
    const capped = analyze(G({ capacity: 100, autoscale: { min: 1, max: 3, target: 0.5, warmup: 30 } }));
    expect(capped.instances.a).toBe(3); // never over max
    expect(capped.success).toBeLessThan(0.8);
  });
  it('the spike scales it up, and `fixed` is what runs before the new ones are ready', () => {
    const g = G({ capacity: 100, autoscale: { min: 1, max: 30, target: 0.5, warmup: 60 } });
    const base = analyze(g, { mult: 1 });
    const peak = analyze(g, { mult: 3 });
    expect(peak.instances.a).toBe(24);
    expect(peak.success).toBeCloseTo(1, 5);
    const cold = analyze(g, { mult: 3, fixed: base.instances });
    expect(cold.instances.a).toBe(8);
    expect(cold.success).toBeLessThan(peak.success);
  });
  it('evaluate reports it and charges for the instances at the normal load', () => {
    const plain = evaluate(G({ capacity: 100, instances: 8 }), { goals: [], stars: [], spike: 3 });
    const auto = evaluate(G({ capacity: 100, autoscale: { min: 1, max: 30, target: 0.5, warmup: 60 } }), { goals: [], stars: [], spike: 3 });
    expect(auto.cost).toBe(plain.cost);
    expect(auto.scaling).toHaveLength(1);
    const r = auto.scaling[0];
    expect([r.base, r.peak, r.capped, r.warmup]).toEqual([8, 24, false, 60]);
    expect(r.costPeak).toBeGreaterThan(r.costBase);
    expect(r.warmupSuccess).toBeLessThan(1);
    expect(plain.scaling).toEqual([]);
  });
  it('a node capped by max says so', () => {
    const m = evaluate(G({ capacity: 100, autoscale: { min: 1, max: 10, target: 0.5, warmup: 60 } }), { goals: [], stars: [], spike: 3 });
    expect(m.scaling[0].capped).toBe(true);
  });
  it('instancesOf of an autoscaled node is its min, a lost instance leaves the rest', () => {
    expect(instancesOf({ autoscale: { min: 3, max: 9, target: 0.6, warmup: 0 } })).toBe(3);
    const g = G({ autoscale: { min: 1, max: 5, target: 0.6, warmup: 0 } });
    expect(loseOne(g, 'a')).toEqual({ dead: new Set(['a']) });
  });
  it('is saved clean and old boards are untouched', () => {
    expect(cleanConfig({ autoscale: { min: 2, max: 1, target: 5, warmup: -3 } }).autoscale).toEqual({ min: 2, max: 2, target: 0.95, warmup: 0 });
    expect(cleanConfig({ autoscale: 'x' })).toEqual({});
    expect(cleanConfig({ autoscale: { min: 'a', max: 3 } })).toEqual({});
    const d = migrateDesign({ nodes: [{ id: 'a', type: 'app', autoscale: { min: 1, max: 4, target: 0.6, warmup: 30 } }, { id: 'b', type: 'app', autoscale: { max: 'x' } as never }], edges: [] });
    expect(d.nodes[0].autoscale).toEqual({ min: 1, max: 4, target: 0.6, warmup: 30 });
    expect(d.nodes[1].autoscale).toBeUndefined();
  });
});
