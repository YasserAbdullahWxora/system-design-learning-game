/* The live numbers on a card (core/live.ts) and the tidy layout (core/layout.ts). */
import { describe, expect, it } from 'vitest';
import { USECASES, analyze, failReason, formatRps, liveHelp, liveLine, liveRole, nodeLive } from '@/core';
import { depthFromClient, tidyLayout } from '@/core/layout.ts';

const T = (n: number) => ({ static: 0, read: n, write: 0, upload: 0 });

describe('nodeLive', () => {
  const an = { util: { a: 0.5, b: 0.8, c: 1.3, d: 0 }, load: { client: T(400), a: T(200), b: T(100), c: T(300), d: T(0) }, dead: new Set(['e']) };
  it('reads req/s and percent, and the state from how full it is', () => {
    expect(nodeLive(an, 'a')).toEqual({ rps: 200, pct: 50, state: 'ok' });
    expect(nodeLive(an, 'b')).toEqual({ rps: 100, pct: 80, state: 'busy' });
    expect(nodeLive(an, 'c')).toEqual({ rps: 300, pct: 130, state: 'over' });
  });
  it('idle when nothing reaches it, dead when Chaos took it down, and null before any analysis', () => {
    expect(nodeLive(an, 'd')?.state).toBe('idle');
    expect(nodeLive(an, 'e')?.state).toBe('dead');
    expect(nodeLive(null, 'a')).toBeNull();
  });
  it('the user shows the requests it sends, no percent', () => {
    expect(nodeLive(an, 'client', true)).toEqual({ rps: 400, pct: 0, state: 'ok' });
  });
  it('works on a real analysis: every component of a use case gets numbers', () => {
    const u = USECASES[0];
    const res = analyze({ nodes: u.nodes, edges: u.edges, traffic: u.traffic, farMs: u.farMs });
    for (const n of u.nodes) {
      const l = nodeLive(res, n.id, n.type === 'client')!;
      expect(l.state, n.id).not.toBe('idle');
      expect(l.rps).toBeGreaterThan(0);
    }
  });
});

describe('formatRps and liveLine', () => {
  it('shortens big numbers', () => {
    expect(formatRps(950)).toBe('950');
    expect(formatRps(1234)).toBe('1.2K');
    expect(formatRps(25000)).toBe('25K');
  });
  it('says what the card shows under the name', () => {
    expect(liveLine({ rps: 490, pct: 62, state: 'ok' })).toBe('490 req/s · 62%');
    expect(liveLine({ rps: 490, pct: 0, state: 'ok' }, true)).toBe('490 req/s');
    expect(liveLine({ rps: 0, pct: 0, state: 'idle' })).toBe('مفيش طلبات');
    expect(liveLine({ rps: 0, pct: 0, state: 'dead' })).toBe('واقع');
  });
});

describe('tidyLayout', () => {
  const nodes = [
    { id: 'client', type: 'client', x: 500, y: 300 },
    { id: 'lb', type: 'lb', x: 40, y: 900 },
    { id: 'a1', type: 'app', x: 700, y: 50 },
    { id: 'a2', type: 'app', x: 100, y: 400 },
    { id: 'db', type: 'db', x: 0, y: 0 },
    { id: 'lone', type: 'cache', x: 300, y: 300 },
  ];
  const edges = [{ from: 'client', to: 'lb' }, { from: 'lb', to: 'a1' }, { from: 'lb', to: 'a2' }, { from: 'a1', to: 'db' }, { from: 'a2', to: 'db' }, { from: 'db', to: 'a1' }];
  const o = { w: 160, h: 60 };

  it('counts arrows from the user, cycles included', () => {
    expect(Object.fromEntries(depthFromClient(nodes, edges))).toEqual({ client: 0, lb: 1, a1: 2, a2: 2, db: 3 });
  });
  it('puts each distance in its own column, left to right; unreached ones last', () => {
    const p = tidyLayout(nodes, edges, o);
    const colX = (id: string) => p[id].x;
    expect(colX('client')).toBe(0); // same left edge as before (the leftmost card was at x 0)
    expect(colX('lb')).toBe(250);
    expect(colX('a1')).toBe(500);
    expect(colX('a2')).toBe(500);
    expect(colX('db')).toBe(750);
    expect(colX('lone')).toBe(1000);
  });
  it('every arrow points to a later column (longest chain), so CDN → Load Balancer puts the LB after the CDN', () => {
    const ns = [
      { id: 'client', type: 'client', x: 0, y: 0 },
      { id: 'cdn', type: 'cdn', x: 0, y: 0 },
      { id: 'lb', type: 'lb', x: 0, y: 0 },
      { id: 'w1', type: 'worker', x: 0, y: 0 },
      { id: 'w2', type: 'worker', x: 0, y: 0 },
    ];
    const es = [{ from: 'client', to: 'cdn' }, { from: 'client', to: 'lb' }, { from: 'cdn', to: 'lb' }, { from: 'lb', to: 'w1' }, { from: 'lb', to: 'w2' }, { from: 'w1', to: 'w2' }];
    expect(Object.fromEntries(depthFromClient(ns, es))).toEqual({ client: 0, cdn: 1, lb: 2, w1: 3, w2: 4 });
    for (const u of USECASES) {
      const d = depthFromClient(u.nodes.map((n) => ({ ...n, x: 0, y: 0 })), u.edges);
      u.edges.forEach((e) => expect(d.get(e.to)!, u.id + ' ' + e.from + '→' + e.to).toBeGreaterThan(d.get(e.from)!));
    }
  });
  it('a card sits near the card that points at it', () => {
    const ns = [
      { id: 'client', type: 'client', x: 0, y: 0 },
      { id: 'a', type: 'app', x: 0, y: 0 },
      { id: 'b', type: 'app', x: 0, y: 100 },
      { id: 'da', type: 'db', x: 0, y: 100 }, // starts low, but its parent a is on top
      { id: 'db', type: 'db', x: 0, y: 0 },
    ];
    const es = [{ from: 'client', to: 'a' }, { from: 'client', to: 'b' }, { from: 'a', to: 'da' }, { from: 'b', to: 'db' }];
    const p = tidyLayout(ns, es, o);
    expect(p.da.y).toBeLessThan(p.db.y);
  });
  it('keeps the top-to-bottom order inside a column, centered on the old middle, on the grid', () => {
    const p = tidyLayout(nodes, edges, o);
    expect(p.a1.y).toBeLessThan(p.a2.y); // a1 was higher
    expect(p.a2.y - p.a1.y).toBe(100); // h + gap
    expect((p.a1.y + p.a2.y) / 2).toBe(450); // old middle: (0 + 900) / 2
    Object.values(p).forEach(({ x, y }) => { expect(x % 10).toBe(0); expect(y % 10).toBe(0); });
  });
  it('no cards overlap after tidying a real use case', () => {
    for (const u of USECASES) {
      const p = Object.values(tidyLayout(u.nodes.map((n) => ({ ...n, x: n.x || 0, y: n.y || 0 })), u.edges, o));
      for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) {
        const overlap = Math.abs(p[i].x - p[j].x) < o.w && Math.abs(p[i].y - p[j].y) < o.h;
        expect(overlap, u.id).toBe(false);
      }
    }
  });
  it('an empty board stays empty', () => {
    expect(tidyLayout([], [], o)).toEqual({});
  });
});

describe('liveHelp: what the card numbers mean', () => {
  it('the user: total requests per second, not internet speed', () => {
    const [r] = liveHelp({ rps: 784, pct: 0, state: 'ok' }, 'client');
    expect(r.k).toBe('784 req/s');
    expect(r.v).toContain('مش سرعة النت');
  });
  it('a component: req/s and how full it is, with its capacity', () => {
    const rows = liveHelp({ rps: 99, pct: 83, state: 'busy' });
    expect(rows.map((r) => r.k)).toEqual(['99 req/s', '83%']);
    expect(rows[1].v).toContain('119 req/s');
  });
  it('a Scheduler sends work on its own; a 3rd party\'s % is of its rate limit', () => {
    expect(liveHelp({ rps: 10, pct: 0, state: 'ok' }, 'cron')[0].v).toContain('Scheduler');
    expect(liveHelp({ rps: 400, pct: 80, state: 'busy' }, 'external')[1].v).toContain('rate limit');
  });
  it('liveRole goes by what a component behaves like', () => {
    expect(['client', 'cron', 'thirdparty', 'app'].map(liveRole)).toEqual(['client', 'cron', 'external', 'node']);
  });
});

describe('C9: why a card fails requests', () => {
  const T2 = (t: Partial<{ static: number; read: number; write: number; upload: number }>) => ({ static: 0, read: 0, write: 0, upload: 0, ...t });
  const run = (nodes: [string, string][], edges: [string, string][], traffic = T2({ upload: 50 })) =>
    analyze({ nodes: nodes.map(([id, type]) => ({ id, type })), edges: edges.map(([from, to]) => ({ from, to })), traffic });
  it('a Queue with no Worker says «مفيش Worker», with the fix', () => {
    const an = run([['c', 'client'], ['a', 'app'], ['q', 'queue']], [['c', 'a'], ['a', 'q']]);
    const why = failReason(an, 'q');
    expect(why?.text).toBe('مفيش Worker');
    expect(why?.fix).toContain('Worker');
    expect(why?.pct).toBe(100);
    expect(failReason(an, 'a')).toBeNull();
  });
  it('an App with no Database says so', () => {
    const an = run([['c', 'client'], ['a', 'app']], [['c', 'a']], T2({ read: 10 }));
    expect(failReason(an, 'a')?.text).toBe('مفيش Database');
  });
  it('a card over its capacity says how much of the requests it drops', () => {
    const an = run([['c', 'client'], ['a', 'app'], ['d', 'db']], [['c', 'a'], ['a', 'd']], T2({ read: 100000 }));
    const why = failReason(an, 'a');
    expect(why?.text).toContain('فوق طاقته');
    expect(why?.text).toContain('%');
  });
  it('a healthy card and a dead one say nothing', () => {
    const an = run([['c', 'client'], ['a', 'app'], ['d', 'db']], [['c', 'a'], ['a', 'd']], T2({ read: 10 }));
    expect(failReason(an, 'a')).toBeNull();
    expect(failReason(null, 'a')).toBeNull();
    expect(failReason({ ...an, dead: new Set(['a']) }, 'a')).toBeNull();
  });
});
