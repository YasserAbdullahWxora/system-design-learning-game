/*
 * D14: a big board (150 components, 300 arrows) must stay cheap. These are the three things every board change
 * pays for: the analysis, the arrow routing, and «ترتيب». The budgets are loose on purpose (a regression to
 * seconds, not a slow laptop); the times are printed so a trend is visible.
 */
import { describe, expect, it } from 'vitest';
import { analyze } from '@/core';
import { tidyLayout } from '@/core/layout.ts';
import { edgePaths } from '@/features/board/geometry.ts';

const TYPES = ['app', 'db', 'cache', 'lb', 'queue', 'cdn'];
function big(nodesN = 150, edgesN = 300) {
  const nodes = [{ id: 'client', type: 'client', x: 40, y: 240 }] as { id: string; type: string; x: number; y: number }[];
  for (let i = 1; i < nodesN; i++) nodes.push({ id: 'n' + i, type: TYPES[i % TYPES.length], x: 300 + (i % 15) * 300, y: 40 + Math.floor(i / 15) * 200 });
  const edges: { from: string; to: string; protocol?: string }[] = [];
  const seen = new Set<string>();
  for (let i = 1; edges.length < edgesN && i < 100000; i++) {
    const a = nodes[(i * 7) % nodes.length].id, b = nodes[(i * 13 + 1 + (i % 11)) % nodes.length].id;
    if (a === b || seen.has(a + b)) continue;
    seen.add(a + b);
    edges.push({ from: a, to: b });
  }
  return { nodes, edges };
}
const time = (name: string, f: () => void, runs = 5) => {
  f(); // warm up
  const t = performance.now();
  for (let i = 0; i < runs; i++) f();
  const ms = (performance.now() - t) / runs;
  console.log(`PERF ${name}: ${ms.toFixed(1)} ms`);
  return ms;
};

describe('150 components and 300 arrows', () => {
  const { nodes, edges } = big();
  it('has the size the plan asks for', () => {
    expect(nodes).toHaveLength(150);
    expect(edges).toHaveLength(300);
  });
  it('analyzes in well under a second', () => {
    expect(time('analyze', () => void analyze({ nodes, edges, traffic: { static: 40, read: 80, write: 10, upload: 0 }, farMs: 0 } as never))).toBeLessThan(1000);
  });
  it('routes every arrow in well under a second (runs on every move while dragging)', () => {
    const size = { w: 190, h: 70 };
    expect(time('edgePaths', () => void edgePaths(nodes as never, edges as never, size as never, true))).toBeLessThan(1000);
  });
  it('tidies in well under a second', () => {
    expect(time('tidyLayout', () => void tidyLayout(nodes as never, edges as never, { w: 190, h: 70 } as never))).toBeLessThan(1000);
  });
});
