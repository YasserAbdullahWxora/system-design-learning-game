/* C10: before and after: a pinned run, a change, and the numbers that moved. */
import { describe, expect, it } from 'vitest';
import { TEMPLATES, compareRuns, evaluate, summarizeRun, type Graph } from '@/core';

const run = (G: Graph, cost = 0) => summarizeRun(G, evaluate(G, { goals: [], stars: [], spike: 1 }), cost);
const blog = TEMPLATES.find((t) => t.id === 'blog')!;
const G0: Graph = { nodes: blog.nodes, edges: blog.edges, traffic: { static: 0, read: 400, write: 20, upload: 0 }, farMs: 0 };
/** the same design with a Cache between the App and the Database */
const withCache = (): Graph => {
  const app = G0.nodes.find((n) => n.type === 'app')!;
  const db = G0.nodes.find((n) => n.type === 'db')!;
  return {
    ...G0,
    nodes: [...G0.nodes, { id: 'cx', type: 'cache', x: 0, y: 0 }],
    edges: [...G0.edges, { from: app.id, to: 'cx' }, { from: 'cx', to: db.id }],
  };
};

describe('compareRuns', () => {
  it('adding a Cache: names the change, latency and DB load fall, the cost rises', () => {
    const c = compareRuns(run(G0, 100), run(withCache(), 150));
    expect(c.change).toBe('+ Cache');
    const by = Object.fromEntries(c.deltas.map((d) => [d.key, d]));
    expect(by.db.text).toMatch(/^DB −\d+%$/);
    expect(by.db.tone).toBe('good');
    expect(by.cost.text).toBe('التكلفة +$50');
    expect(by.cost.tone).toBe('bad');
    expect(c.line.startsWith('+ Cache: ')).toBe(true);
  });
  it('the same design: no change, no deltas', () => {
    const c = compareRuns(run(G0, 100), run(G0, 100));
    expect(c.deltas).toEqual([]);
    expect(c.change).toBe('تعديل في الوصلات أو الإعدادات');
    expect(c.line).toContain('مفيش فرق');
  });
  it('removing a part is a minus, and a part added twice says how many', () => {
    const a = run(withCache());
    const b = run(G0);
    expect(compareRuns(a, b).change).toBe('− Cache');
    const two = { ...a, counts: { ...a.counts, cache: 2 } };
    expect(compareRuns(b, two).change).toBe('+ 2 Cache');
  });
  it('a worse success is flagged bad', () => {
    const a = run(G0);
    const c = compareRuns(a, { ...a, success: a.success - 0.2 });
    expect(c.deltas[0]).toMatchObject({ key: 'success', text: 'نجاح الطلبات −20%', tone: 'bad' });
  });
});
