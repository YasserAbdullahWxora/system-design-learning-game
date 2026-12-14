/* C15: traffic that changes over time: the profiles, autoscaling that takes its warmup, a cold cache after a herd. */
import { describe, expect, it } from 'vitest';
import { PROFILES, analyze, describeTimeline, profileMoment, profileOf, runTimeline, summarizeTimeline, type Graph } from '@/core';
import { randomGraph } from './randomGraph.ts';

const G = (app: object = {}, extra: object[] = []): Graph => ({
  nodes: [{ id: 'c', type: 'client' }, { id: 'a', type: 'app', capacity: 100, ...app }, { id: 'd', type: 'db', capacity: 100000 }, ...extra as never[]],
  edges: [{ from: 'c', to: 'a' }, { from: 'a', to: 'd' }],
  traffic: { static: 0, read: 100, write: 0, upload: 0 },
});
const run = (g: Graph, id: 'spike' | 'ramp' | 'day' | 'herd', peak: number) => {
  const p = profileOf(id);
  return runTimeline(g, profileMoment(id, peak), p.duration, p.steps);
};

describe('C15 profiles', () => {
  it('spike: normal, then the peak for a while, then normal', () => {
    const f = profileMoment('spike', 5);
    const D = profileOf('spike').duration;
    expect([f(0).mult, f(0.5 * D).mult, f(0.9 * D).mult]).toEqual([1, 5, 1]);
  });
  it('ramp rises to the peak', () => {
    const f = profileMoment('ramp', 4);
    const D = profileOf('ramp').duration;
    expect(f(0).mult).toBe(1);
    expect(f(D).mult).toBe(4);
    expect(f(D / 2).mult).toBeCloseTo(2.5, 9);
  });
  it('day: quiet at night, busiest in the evening, never above the peak', () => {
    const f = profileMoment('day', 3);
    const night = f(3 * 3600).mult, eve = f(20.5 * 3600).mult;
    expect(night).toBeLessThan(1);
    expect(eve).toBeGreaterThan(2.5);
    for (let h = 0; h < 24; h += 0.25) expect(f(h * 3600).mult).toBeLessThanOrEqual(3 + 1e-9);
  });
  it('herd: a burst with an empty cache, both fading away', () => {
    const f = profileMoment('herd', 6);
    const D = profileOf('herd').duration;
    expect(f(0.1 * D)).toEqual({ mult: 1 });
    const a = f(0.2 * D), b = f(0.5 * D);
    expect(a.mult).toBe(6);
    expect(a.hitScale).toBe(0);
    expect(b.mult).toBeLessThan(a.mult);
    expect(f(0.9 * D).hitScale).toBe(1);
  });
  it('every profile has a name and a duration', () => {
    expect(PROFILES.map((p) => p.id)).toEqual(['spike', 'ramp', 'day', 'herd']);
  });
});

describe('C15 timelines', () => {
  it('a design that holds the spike stays up all along', () => {
    const pts = run(G({ capacity: 1000 }), 'spike', 5);
    const s = summarizeTimeline(pts);
    expect(s.minSuccess).toBeCloseTo(1, 6);
    expect(s.secondsBelow).toBe(0);
    expect(describeTimeline(s, 'spike')).toMatch(/استحمل/);
  });
  it('a design that does not fails during the spike, and only then', () => {
    const pts = run(G(), 'spike', 5);
    const D = profileOf('spike').duration;
    expect(pts.find((p) => p.t === 0.5 * D)!.success).toBeLessThan(0.5);
    expect(pts[0].success).toBeCloseTo(1, 6);
    expect(pts[pts.length - 1].success).toBeCloseTo(1, 6);
    const s = summarizeTimeline(pts);
    expect(s.secondsBelow).toBeGreaterThan(0);
    expect(describeTimeline(s, 'spike')).toMatch(/أقل نجاح/);
  });
  it('autoscaling with a warmup dips at first and then catches up; with no warmup it does not dip', () => {
    const slow = run(G({ autoscale: { min: 1, max: 30, target: 0.6, warmup: 30 } }), 'spike', 5);
    const fast = run(G({ autoscale: { min: 1, max: 30, target: 0.6, warmup: 0 } }), 'spike', 5);
    const D = profileOf('spike').duration;
    const at = (pts: typeof slow, t: number) => pts.find((p) => Math.abs(p.t - t) < 1e-6)!;
    expect(at(fast, 0.4 * D).success).toBeCloseTo(1, 6);
    expect(at(slow, 0.4 * D).success).toBeLessThan(0.9);
    // 30 s later (the warmup) the new instances serve, still inside the spike
    expect(at(slow, 0.4 * D + 40).success).toBeGreaterThan(0.99);
    expect(at(slow, 0.4 * D + 40).instances.a).toBeGreaterThan(at(slow, 0.4 * D).instances.a);
    // after the spike it lets the extra instances go
    expect(at(slow, 0.9 * D).instances.a).toBeLessThan(at(slow, 0.5 * D).instances.a);
  });
  it('a herd: the cache is empty, so the database takes it all, and it recovers as the cache fills', () => {
    const g: Graph = {
      nodes: [{ id: 'c', type: 'client' }, { id: 'a', type: 'app', capacity: 100000 }, { id: 'k', type: 'cache', capacity: 100000 }, { id: 'd', type: 'db', capacity: 300 }],
      edges: [{ from: 'c', to: 'a' }, { from: 'a', to: 'k' }, { from: 'k', to: 'd' }],
      traffic: { static: 0, read: 500, write: 0, upload: 0 },
    };
    expect(analyze(g).success).toBeCloseTo(1, 6); // warm: the cache answers 80%
    const pts = run(g, 'herd', 1);
    const D = profileOf('herd').duration;
    expect(pts.find((p) => p.t === 0.2 * D)!.success).toBeLessThan(0.7);
    expect(pts[pts.length - 1].success).toBeCloseTo(1, 6);
  });
  it('hitScale 1 / missing changes nothing in analyze', () => {
    const g = G();
    expect(analyze(g, { hitScale: 1 }).success).toBe(analyze(g).success);
  });
});

describe('C15 invariants on random graphs', () => {
  it('every point is a sane number, for all the profiles', () => {
    for (let seed = 1; seed <= 120; seed++) {
      const g = randomGraph(seed);
      for (const p of PROFILES) {
        const pts = runTimeline(g, profileMoment(p.id, 4), p.duration, 12);
        for (const q of pts) {
          expect(Number.isFinite(q.success)).toBe(true);
          expect(q.success).toBeGreaterThanOrEqual(0);
          expect(q.success).toBeLessThanOrEqual(1 + 1e-9);
          expect(Number.isNaN(q.latency) || Number.isNaN(q.p95)).toBe(false);
          for (const v of Object.values(q.instances)) expect(v).toBeGreaterThanOrEqual(0);
        }
      }
    }
  }, 60_000);
});
