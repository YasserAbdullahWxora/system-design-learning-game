/* C8: what is wrong with a drawing is found before it runs. */
import { describe, expect, it } from 'vitest';
import { errorsOf, notesOf, problemsOf, validateDesign, type Graph, type GraphNode } from '@/core';
import { ALL_COMP } from '@/core/data.ts';
import type { ComponentCatalog } from '@/core';
import { randomGraph } from './randomGraph.ts';

const g = (nodes: [string, string, Partial<GraphNode>?][], edges: [string, string][]): Pick<Graph, 'nodes' | 'edges'> => ({
  nodes: nodes.map(([id, type, x]) => ({ id, type, ...x })),
  edges: edges.map(([from, to]) => ({ from, to })),
});
const codes = (G: Pick<Graph, 'nodes' | 'edges'>) => validateDesign(G).map((i) => i.code);

describe('validateDesign', () => {
  it('a sound design has nothing to say', () => {
    expect(validateDesign(g([['c', 'client'], ['l', 'lb'], ['a', 'app'], ['d', 'db']], [['c', 'l'], ['l', 'a'], ['a', 'd']]))).toEqual([]);
  });
  it('a blank board (only the user) is not an error', () => {
    expect(validateDesign(g([['c', 'client']], []))).toEqual([]);
  });
  it('a bad arrow: to the user, to a Scheduler, a Database calling a service, a self loop, a duplicate, one to nowhere', () => {
    expect(codes(g([['c', 'client'], ['a', 'app']], [['c', 'a'], ['a', 'c']]))).toContain('edge-into-user');
    expect(codes(g([['c', 'client'], ['a', 'app'], ['cr', 'cron']], [['c', 'a'], ['a', 'cr']]))).toContain('edge-into-scheduler');
    expect(codes(g([['c', 'client'], ['a', 'app'], ['d', 'db']], [['c', 'a'], ['d', 'a']]))).toContain('edge-backwards');
    expect(codes(g([['c', 'client'], ['a', 'app']], [['c', 'a'], ['a', 'a']]))).toContain('self-loop');
    expect(codes(g([['c', 'client'], ['a', 'app'], ['d', 'db']], [['c', 'a'], ['a', 'd'], ['a', 'd']]))).toContain('duplicate-edge');
    expect(codes(g([['c', 'client'], ['a', 'app']], [['c', 'a'], ['a', 'ghost']]))).toContain('dangling-edge');
  });
  it('the usual arrows are fine: DB → replica, DB → cache sync, DB → search, worker → storage, 3rd party → app webhook', () => {
    const G = g([['c', 'client'], ['a', 'app'], ['d', 'db'], ['r', 'replica'], ['s', 'search'], ['x', 'thirdparty']],
      [['c', 'a'], ['a', 'd'], ['d', 'r'], ['d', 's'], ['x', 'a']]);
    expect(validateDesign(G)).toEqual([]);
  });
  it('a component with no way out: the user, an App, a Load Balancer, a Queue', () => {
    const lonely = validateDesign(g([['c', 'client'], ['a', 'app']], []));
    expect(lonely.map((i) => [i.code, i.ids[0], i.sev])).toEqual(expect.arrayContaining([['no-exit', 'c', 'error'], ['no-exit', 'a', 'error']]));
    expect(codes(g([['c', 'client'], ['l', 'lb'], ['a', 'app'], ['d', 'db']], [['c', 'l'], ['a', 'd']]))).toContain('no-exit'); // the LB leads nowhere
    expect(validateDesign(g([['c', 'client'], ['a', 'app'], ['d', 'db']], [['c', 'a'], ['a', 'd']])).some((i) => i.code === 'no-exit')).toBe(false); // a Database is where it ends
  });
  it('a Queue without a Worker is an error, with the fix', () => {
    const issues = validateDesign(g([['c', 'client'], ['a', 'app'], ['q', 'queue'], ['d', 'db']], [['c', 'a'], ['a', 'q'], ['a', 'd']]));
    const q = issues.find((i) => i.code === 'queue-no-worker')!;
    expect(q.sev).toBe('error');
    expect(q.ids).toEqual(['q']);
    expect(q.fix).toContain('Worker');
    expect(codes(g([['c', 'client'], ['a', 'app'], ['q', 'queue'], ['w', 'worker'], ['d', 'db']], [['c', 'a'], ['a', 'q'], ['q', 'w'], ['w', 'd'], ['a', 'd']]))).toEqual([]);
  });
  it('a Worker that no Queue feeds is a warning, not an error', () => {
    const i = validateDesign(g([['c', 'client'], ['a', 'app'], ['w', 'worker'], ['d', 'db']], [['c', 'a'], ['a', 'd'], ['w', 'd']])).find((x) => x.code === 'worker-no-queue')!;
    expect(i.sev).toBe('warn');
    expect(errorsOf([i])).toEqual([]);
  });
  it('«رسم بس» cards and their arrows are not judged (they are not simulated)', () => {
    const G = g([['c', 'client'], ['a', 'app'], ['d', 'db'], ['q', 'queue', { visualOnly: true }]], [['c', 'a'], ['a', 'd'], ['a', 'q']]);
    expect(validateDesign(G)).toEqual([]);
  });
  it('never throws, and every issue points at cards that exist, on 1000 random graphs', () => {
    for (let seed = 1; seed <= 1000; seed++) {
      const G = randomGraph(seed);
      const ids = new Set(G.nodes.map((n) => n.id));
      for (const i of validateDesign(G)) {
        expect(i.text.length).toBeGreaterThan(0);
        expect(i.fix.length).toBeGreaterThan(0);
        i.ids.forEach((id) => expect(ids.has(id)).toBe(true));
      }
    }
  }, 60_000);
});

describe('T-079: a problem is not a note', () => {
  const noExit = (G: Pick<Graph, 'nodes' | 'edges'>, id: string) => validateDesign(G).find((i) => i.code === 'no-exit' && i.ids[0] === id);
  it('a CDN with no way out is a note (info), with the reason', () => {
    const i = noExit(g([['c', 'client'], ['n', 'cdn']], [['c', 'n']]), 'n')!;
    expect(i.sev).toBe('info');
    expect(i.text).toContain('لأن');
  });
  it('a Cache with no Database behind it stays a warning, with the reason', () => {
    const i = noExit(g([['c', 'client'], ['a', 'app'], ['k', 'cache'], ['d', 'db']], [['c', 'a'], ['a', 'k'], ['a', 'd']]), 'k')!;
    expect(i.sev).toBe('warn');
    expect(i.text).toContain('لأن');
  });
  it('a custom component built on a CDN is a note too', () => {
    const comp = { ...ALL_COMP, edge2: { ...ALL_COMP.cdn, base: 'cdn' } } as ComponentCatalog;
    const G = g([['c', 'client'], ['n', 'edge2']], [['c', 'n']]);
    expect(validateDesign(G, comp).find((i) => i.ids[0] === 'n')!.sev).toBe('info');
  });
  it('the other no-exit rules are untouched: an App is an error, a Load Balancer a warning, a Queue without a Worker an error', () => {
    expect(noExit(g([['c', 'client'], ['a', 'app']], [['c', 'a']]), 'a')!.sev).toBe('error');
    expect(noExit(g([['c', 'client'], ['l', 'lb']], [['c', 'l']]), 'l')!.sev).toBe('warn');
    expect(validateDesign(g([['c', 'client'], ['a', 'app'], ['q', 'queue']], [['c', 'a'], ['a', 'q']])).find((i) => i.code === 'queue-no-worker')!.sev).toBe('error');
  });
  it('problemsOf counts errors and warnings, notesOf only the info; notes never block a run', () => {
    const issues = validateDesign(g([['c', 'client'], ['n', 'cdn'], ['a', 'app'], ['k', 'cache'], ['d', 'db']], [['c', 'n'], ['c', 'a'], ['a', 'k'], ['a', 'd']]));
    expect(notesOf(issues).map((i) => i.ids[0])).toEqual(['n']);
    expect(problemsOf(issues).map((i) => i.ids[0])).toEqual(['k']);
    expect(errorsOf(issues)).toEqual([]);
  });
});
