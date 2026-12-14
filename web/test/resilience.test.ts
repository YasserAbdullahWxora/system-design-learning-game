/* C17: retries, timeouts and the retry storm, plus the Rate Limiter and the Circuit Breaker. */
import { describe, expect, it } from 'vitest';
import { analyze, attemptsFor, cleanConfig, evaluate, type Graph } from '@/core';

/** client → app → db; the db handles `dbCap`/s, the load is `read`/s. */
const G = (app: object, dbCap: number, read = 100): Graph => ({
  nodes: [{ id: 'c', type: 'client' }, { id: 'a', type: 'app', capacity: 100000, ...app }, { id: 'd', type: 'db', capacity: dbCap }],
  edges: [{ from: 'c', to: 'a' }, { from: 'a', to: 'd' }],
  traffic: { static: 0, read, write: 0, upload: 0 },
});

describe('C17 retries', () => {
  it('the multiplier: no failures = 1 try, everything failing = r+1 tries', () => {
    expect(attemptsFor(1, 3)).toBe(1);
    expect(attemptsFor(0, 3)).toBe(4);
    expect(attemptsFor(0.5, 1)).toBeCloseTo(1.5, 9);
  });
  it('without retries nothing changes', () => {
    const a = analyze(G({}, 100));
    const b = analyze(G({ retries: 0 }, 100));
    expect(b.success).toBe(a.success);
    expect(b.attempts).toEqual({});
  });
  it('a healthy system is not retried: 1 try, same numbers', () => {
    const a = analyze(G({}, 1000));
    const r = analyze(G({ retries: 3 }, 1000));
    expect(r.attempts.a).toBeCloseTo(1, 6);
    expect(r.success).toBeCloseTo(a.success, 6);
    expect(r.units.d).toBeCloseTo(a.units.d, 6);
  });
  it('a retry storm: a database a little short is hit with more and more calls', () => {
    const no = analyze(G({}, 90)); // 100 req/s on a db that handles 90
    const re = analyze(G({ retries: 3 }, 90));
    expect(re.attempts.a).toBeGreaterThan(1.05);
    expect(re.units.d).toBeGreaterThan(no.units.d * 1.05);
    expect(re.util.d).toBeGreaterThan(no.util.d);
  });
  it('a deeper overload makes it worse: retries ×5 on a db at 25% of the load', () => {
    const a = analyze(G({ retries: 5 }, 25));
    expect(a.attempts.a).toBeGreaterThan(2);
    expect(a.util.d).toBeGreaterThan(2);
    expect(a.success).toBeLessThanOrEqual(1);
  });
  it('the storm is said as a warning when retries leave the system worse off', () => {
    const m = evaluate(G({ retries: 5 }, 40), { goals: [], stars: [], spike: 1 });
    expect(m.warnings.some((w) => /retry storm|Retry/i.test(w.text))).toBe(true);
    const calm = evaluate(G({ retries: 2 }, 1000), { goals: [], stars: [], spike: 1 });
    expect(calm.warnings.some((w) => /retry storm/i.test(w.text))).toBe(false);
  });
});

describe('C17 timeouts', () => {
  const ext = (timeoutMs?: number): Graph => ({
    nodes: [{ id: 'c', type: 'client' }, { id: 'a', type: 'app', ...(timeoutMs ? { timeoutMs } : {}) }, { id: 'd', type: 'db' }, { id: 'x', type: 'thirdparty' }],
    edges: [{ from: 'c', to: 'a' }, { from: 'a', to: 'd' }, { from: 'a', to: 'x' }],
    traffic: { static: 0, read: 50, write: 0, upload: 0 },
  });
  it('a call slower than the timeout fails, and the reason says so', () => {
    const a = analyze(ext(100));
    expect(a.success).toBe(0);
    expect(a.fails.timeout).toBeGreaterThan(0);
    expect(Object.keys(a.failAt.a)).toContain('timeout');
  });
  it('a generous timeout changes nothing', () => {
    expect(analyze(ext(5000)).success).toBeCloseTo(analyze(ext()).success, 9);
  });
  it('timeouts plus retries pile load on what is slow', () => {
    const g = ext(100);
    g.nodes[1].retries = 2;
    const a = analyze(g);
    expect(a.units.x).toBeGreaterThan(analyze(ext(100)).units.x * 2.5);
  });
});

describe('C17 Rate Limiter', () => {
  it('lets through only its limit, turns the rest away, and the database is spared', () => {
    const open = analyze(G({}, 100, 400));
    const lim = analyze(G({ rateLimit: 100 }, 100, 400));
    expect(lim.units.d).toBeLessThan(open.units.d);
    expect(lim.util.d).toBeLessThanOrEqual(1.0001);
    expect(lim.limited.a).toBeCloseTo(300, 3);
    expect(lim.fails['rate-limited']).toBeGreaterThan(0);
    expect(lim.success).toBeCloseTo(0.25, 3);
  });
  it('under its limit it does nothing', () => {
    const a = analyze(G({ rateLimit: 1000 }, 1000, 100));
    expect(a.limited.a).toBe(0);
    expect(a.success).toBeCloseTo(1, 9);
  });
});

describe('C17 Circuit Breaker', () => {
  it('opens when what it calls fails, so the database gets room to recover', () => {
    const no = analyze(G({ }, 50, 200));
    const cb = analyze(G({ breaker: true }, 50, 200));
    expect(cb.breakerOpen.a).toBeGreaterThan(0.1);
    expect(cb.util.d).toBeLessThan(no.util.d);
    expect(cb.fails['circuit-open']).toBeGreaterThan(0);
  });
  it('stays shut while all is well', () => {
    const cb = analyze(G({ breaker: true }, 1000, 100));
    expect(cb.breakerOpen.a).toBe(0);
    expect(cb.success).toBeCloseTo(1, 9);
  });
});

describe('C17 saved settings', () => {
  it('are cleaned', () => {
    expect(cleanConfig({ retries: 0, timeoutMs: 0, rateLimit: 0, breaker: false })).toEqual({});
    expect(cleanConfig({ retries: 3.7, timeoutMs: 800.4, rateLimit: 50, breaker: true })).toEqual({ retries: 3, timeoutMs: 800, rateLimit: 50, breaker: true });
    expect(cleanConfig({ retries: 50 }).retries).toBe(5);
    expect(cleanConfig({ retries: '3', breaker: 'yes' })).toEqual({});
  });
});
