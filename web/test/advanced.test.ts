/*
 * The Advanced block (R3): each of the 6 components and its behavior in the simulation, the edge rules they get,
 * and custom components that behave like one of them.
 */
import { describe, expect, it } from 'vitest';
import {
  ADVANCED, ADVANCED_COMP, CATS, CRON_BURST, CRON_RPS, EXT_LAT, SEARCH_SHARE, analyze, basesOf, catOf, createCustomRegistry,
  evaluate, findSpofs, ruleFor, type Graph, type GraphEdge, type GraphNode, type Traffic,
} from '@/core';

const T = (t: Partial<Traffic>): Traffic => ({ static: 0, read: 0, write: 0, upload: 0, ...t });
const g = (nodes: [string, string][], edges: [string, string][], traffic: Partial<Traffic>): Graph => ({
  nodes: nodes.map(([id, type]): GraphNode => ({ id, type })),
  edges: edges.map(([from, to]): GraphEdge => ({ from, to })),
  traffic: T(traffic),
});
const load = (an: ReturnType<typeof analyze>, id: string) => {
  const l = an.load[id];
  return l.static + l.read + l.write + l.upload;
};
const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 6);
const warns = (G: Graph) => evaluate(G, { goals: [], stars: [], spike: 1 }).warnings.map((w) => w.text);

describe('the Advanced catalog', () => {
  it('has the 8 components (T-082 added 2 aliases), apart from the basics, each in a category', () => {
    expect(ADVANCED).toEqual(['gateway', 'wsgateway', 'frontend', 'search', 'topic', 'cron', 'thirdparty', 'push']);
    for (const t of ADVANCED) {
      expect(ADVANCED_COMP[t].advanced).toBe(true);
      expect(ADVANCED_COMP[t].unlock).toBeNull();
      expect(catOf(t, ADVANCED_COMP)).not.toBeNull();
    }
  });
});

describe('API Gateway', () => {
  it('routes requests to the services behind it', () => {
    const G = g([['c', 'client'], ['gw', 'gateway'], ['a1', 'app'], ['a2', 'app'], ['db', 'db']],
      [['c', 'gw'], ['gw', 'a1'], ['gw', 'a2'], ['a1', 'db'], ['a2', 'db']], { read: 100, write: 20 });
    const an = analyze(G);
    close(an.success, 1);
    close(load(an, 'gw'), 120);
    close(load(an, 'a1'), 60);
  });
  it('a dead-end gateway fails the requests', () => {
    const an = analyze(g([['c', 'client'], ['gw', 'gateway']], [['c', 'gw']], { read: 100 }));
    expect(an.success).toBe(0);
    close(an.fails['gateway-dead-end'], 100);
  });
});

describe('Web Frontend', () => {
  it('serves the pages itself and sends data requests on to the API', () => {
    const G = g([['c', 'client'], ['fe', 'frontend'], ['a', 'app'], ['db', 'db']],
      [['c', 'fe'], ['fe', 'a'], ['a', 'db']], { static: 200, read: 50 });
    const an = analyze(G);
    close(an.success, 1);
    close(an.load.fe.static, 200);
    close(an.load.a.static, 0);
    close(an.load.db.read, 50);
    expect(an.stats.staticAtApp).toBe(0);
  });
  it('with no API, the data requests fail and a note says why', () => {
    const G = g([['c', 'client'], ['fe', 'frontend']], [['c', 'fe']], { static: 100, read: 100 });
    close(analyze(G).success, 0.5);
    expect(warns(G).some((w) => w.includes('Web Frontend مش موصول بـ API'))).toBe(true);
  });
});

describe('Search Index (derived store)', () => {
  const nodes: [string, string][] = [['c', 'client'], ['a', 'app'], ['db', 'db'], ['s', 'search']];
  it('takes SEARCH_SHARE of the App reads, and is filled by an async arrow from the Database', () => {
    const G = g(nodes, [['c', 'a'], ['a', 'db'], ['a', 's'], ['db', 's']], { read: 100, write: 10 });
    const an = analyze(G);
    close(an.success, 1);
    close(an.load.s.read, 100 * SEARCH_SHARE);
    close(an.load.db.read, 100 * (1 - SEARCH_SHARE));
    close(an.load.s.write, 10); // every write that lands in the Database is indexed
    expect(warns(G).some((w) => w.includes('مش بيتملي'))).toBe(false);
  });
  it('with nothing filling it, the searches fail and a note says so', () => {
    const G = g(nodes, [['c', 'a'], ['a', 'db'], ['a', 's']], { read: 100 });
    const an = analyze(G);
    close(an.success, 1 - SEARCH_SHARE);
    close(an.fails['search-empty'], 100 * SEARCH_SHARE);
    expect(warns(G).some((w) => w.includes('الـ Search Index مش بيتملي'))).toBe(true);
  });
  it('a Worker can fill it too', () => {
    const G = g([...nodes, ['q', 'queue'], ['w', 'worker']],
      [['c', 'a'], ['a', 'db'], ['a', 's'], ['a', 'q'], ['q', 'w'], ['w', 'db'], ['w', 's']], { read: 100, upload: 5 });
    const an = analyze(G);
    close(an.success, 1);
    close(an.load.s.write, 5);
  });
});

describe('Topic (fan-out)', () => {
  it('gives every subscriber a full copy, where a Queue splits the messages', () => {
    const edges: [string, string][] = [['c', 'a'], ['a', 'm'], ['m', 'w1'], ['m', 'w2']];
    const topic = analyze(g([['c', 'client'], ['a', 'app'], ['m', 'topic'], ['w1', 'worker'], ['w2', 'worker']], edges, { upload: 10 }));
    const queue = analyze(g([['c', 'client'], ['a', 'app'], ['m', 'queue'], ['w1', 'worker'], ['w2', 'worker']], edges, { upload: 10 }));
    close(topic.success, 1);
    close(load(topic, 'w1'), 10);
    close(load(topic, 'w2'), 10);
    close(load(queue, 'w1'), 5);
  });
  it('an App publishes its writes on a Topic it is linked to', () => {
    const G = g([['c', 'client'], ['a', 'app'], ['db', 'db'], ['t', 'topic'], ['w', 'worker'], ['s', 'search']],
      [['c', 'a'], ['a', 'db'], ['a', 't'], ['t', 'w'], ['t', 's']], { write: 20 });
    const an = analyze(G);
    close(an.success, 1);
    close(load(an, 't'), 20);
    close(load(an, 'w'), 20);
    close(an.load.s.write, 20);
  });
  it('App → Topic → the same App does not go round', () => {
    const G = g([['c', 'client'], ['a', 'app'], ['db', 'db'], ['t', 'topic']], [['c', 'a'], ['a', 'db'], ['a', 't'], ['t', 'a']], { write: 10 });
    const an = analyze(G);
    close(an.success, 1);
    close(load(an, 't'), 10);
  });
  it('with no subscriber, a note says the messages are lost', () => {
    const G = g([['c', 'client'], ['a', 'app'], ['t', 'topic']], [['c', 'a'], ['a', 't']], { upload: 10 });
    close(analyze(G).fails['topic-no-sub'], 10);
    expect(warns(G).some((w) => w.includes('الـ Topic مفيش حد مشترك'))).toBe(true);
  });
});

describe('Scheduler (cron)', () => {
  const G = g([['c', 'client'], ['a', 'app'], ['db', 'db'], ['cr', 'cron'], ['q', 'queue'], ['w', 'worker']],
    [['c', 'a'], ['a', 'db'], ['cr', 'q'], ['q', 'w'], ['w', 'db']], { read: 50 });
  it('makes CRON_RPS of background work on its own, which no user waits for', () => {
    const an = analyze(G);
    expect(an.cronRate).toBe(CRON_RPS);
    close(load(an, 'w'), CRON_RPS);
    close(an.load.db.read, 50);
    close(an.stats.total, 50); // background work is not counted as requests
    close(an.success, 1);
  });
  it('running it now sends CRON_BURST at once, and the shared Database feels it', () => {
    const now = analyze(G, { cronBurst: true });
    expect(now.cronRate).toBe(CRON_BURST);
    close(load(now, 'w'), CRON_BURST);
    expect(now.util.w).toBeGreaterThan(analyze(G).util.w);
  });
  it('a burst straight onto the Database hurts the users', () => {
    const direct = g([['c', 'client'], ['a', 'app'], ['db', 'db'], ['cr', 'cron']], [['c', 'a'], ['a', 'db'], ['cr', 'a']], { read: 100 });
    expect(analyze(direct).success).toBeCloseTo(1, 6);
    expect(analyze(direct, { cronBurst: true }).success).toBeLessThan(0.6);
  });
  it('a graph with no Scheduler carries no cronRate', () => {
    expect('cronRate' in analyze(g([['c', 'client']], [], {}))).toBe(false);
  });
  it('alone, a note says it runs nothing', () => {
    expect(warns(g([['c', 'client'], ['cr', 'cron']], [], {})).some((w) => w.includes('الـ Scheduler مش موصول'))).toBe(true);
  });
});

describe('3rd-party API (external)', () => {
  const nodes: [string, string][] = [['c', 'client'], ['a', 'app'], ['db', 'db'], ['x', 'thirdparty']];
  const direct = g(nodes, [['c', 'a'], ['a', 'db'], ['a', 'x']], { write: 20 });
  it('every request through the App waits for it: slower by about EXT_LAT', () => {
    const without = analyze(g(nodes, [['c', 'a'], ['a', 'db']], { write: 20 }));
    const an = analyze(direct);
    close(an.success, 1);
    close(load(an, 'x'), 20);
    expect(an.latency - without.latency).toBeGreaterThanOrEqual(EXT_LAT);
  });
  it('when it is down, the App requests fail with it, and it is a SPOF', () => {
    const an = analyze(direct, { dead: new Set(['x']) });
    expect(an.success).toBe(0);
    close(an.fails['external-down'], 20);
    expect(findSpofs(direct, analyze(direct))).toContain('x');
    expect(warns(direct).some((w) => w.includes('مستني الـ 3rd-party API'))).toBe(true);
  });
  it('behind a Queue and a Worker, the users never notice it going down', () => {
    const G = g([...nodes, ['q', 'queue'], ['w', 'worker']], [['c', 'a'], ['a', 'db'], ['a', 'q'], ['q', 'w'], ['w', 'x']], { write: 20, upload: 10 });
    close(analyze(G, { dead: new Set(['x']) }).success, 1);
    expect(findSpofs(G, analyze(G))).not.toContain('x');
  });
  it('several Apps calling the same one: it is a SPOF once, with one note', () => {
    const G = g([['c', 'client'], ['l', 'lb'], ['a1', 'app'], ['a2', 'app'], ['db', 'db'], ['x', 'thirdparty']],
      [['c', 'l'], ['l', 'a1'], ['l', 'a2'], ['a1', 'db'], ['a2', 'db'], ['a1', 'x'], ['a2', 'x']], { read: 50, write: 20 });
    const ev = evaluate(G, { goals: [], stars: [], spike: 1 });
    expect(ev.spofIds.filter((id) => id === 'x')).toHaveLength(1);
    expect(ev.warnings.filter((w) => w.text.includes('مستني الـ 3rd-party API'))).toHaveLength(1);
    expect(ev.warnings.filter((w) => w.text.includes('3rd-party API نقطة ضعف'))).toHaveLength(1);
    expect(ev.spof).toBe(new Set(ev.spofIds).size);
  });
  it('its limit (cap) can be the bottleneck', () => {
    const reg = createCustomRegistry(null, { genId: () => 'xbig' });
    reg.saveCustom({ label: 'Big App', catId: 'compute', base: 'app', cap: 5000, cost: 60 });
    reg.saveCustom({ id: 'xbigdb', label: 'Big DB', catId: 'database', base: 'db', cap: 5000, cost: 60 });
    const G = g([['c', 'client'], ['a', 'xbig'], ['db', 'xbigdb'], ['x', 'thirdparty']], [['c', 'a'], ['a', 'db'], ['a', 'x']], { read: 1000 });
    const an = analyze(G, null, reg.comp);
    expect(an.util.x).toBeGreaterThan(1.02);
    expect(an.bottleneck).toBe('x');
    expect(an.success).toBeLessThan(0.6);
  });
});

describe('custom components can behave like an Advanced one', () => {
  it('each category offers its Advanced behaviors after its basics', () => {
    expect(basesOf(CATS.find((k) => k.id === 'messaging')!)).toEqual(['queue', 'worker', 'topic', 'cron']);
    expect(basesOf(CATS.find((k) => k.id === 'database')!)).toEqual(['db', 'replica', 'search']);
  });
  it('a custom "Kafka" behaving like a Topic fans out like one', () => {
    const reg = createCustomRegistry(null, { genId: () => 'xkafka' });
    reg.saveCustom({ label: 'Kafka', catId: 'messaging', base: 'topic', cap: 9000, cost: 60 });
    const G = g([['c', 'client'], ['a', 'app'], ['k', 'xkafka'], ['w1', 'worker'], ['w2', 'worker']],
      [['c', 'a'], ['a', 'k'], ['k', 'w1'], ['k', 'w2']], { upload: 10 });
    const an = analyze(G, null, reg.comp);
    close(an.success, 1);
    close(load(an, 'w1'), 10);
    close(an.util.k, 10 / 9000);
    expect(ruleFor('app', 'xkafka', reg.comp)).toMatchObject({ kind: 'async', protocol: 'Publish' });
  });
});

describe('edge rules for the Advanced block', () => {
  it.each([
    ['client', 'gateway', 'sync', 'HTTPS', true],
    ['gateway', 'app', 'sync', 'HTTP', true],
    ['client', 'frontend', 'sync', 'HTTPS', true],
    ['db', 'search', 'async', 'Index', true],
    ['worker', 'search', 'async', 'Index', true],
    ['app', 'search', 'sync', 'Search', true],
    ['app', 'topic', 'async', 'Publish', true],
    ['topic', 'worker', 'async', 'Consume', true],
    ['cron', 'queue', 'async', 'Schedule', true],
    ['app', 'thirdparty', 'sync', 'HTTP API', false],
    ['worker', 'thirdparty', 'sync', 'HTTP API', false],
  ])('%s → %s is %s %s', (from, to, kind, protocol, auto) => {
    expect(ruleFor(from, to)).toMatchObject({ kind, protocol, auto });
  });
});
