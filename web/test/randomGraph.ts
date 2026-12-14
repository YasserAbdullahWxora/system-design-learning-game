/* Seeded random graphs for the property tests (C1). */
import { ALL_COMP } from '@/core/data.ts';
import type { Graph, GraphEdge, GraphNode } from '@/core/types.ts';

const TYPES = Object.keys(ALL_COMP).filter((t) => t !== 'client');

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomGraph(seed: number): Graph {
  const r = rng(seed);
  const int = (n: number) => Math.floor(r() * n);
  const nodes: GraphNode[] = Array.from({ length: 1 + int(2) }, (_, i) => ({ id: 'c' + i, type: 'client' }));
  const count = int(12);
  for (let i = 0; i < count; i++) nodes.push({
      id: 'n' + i, type: TYPES[int(TYPES.length)],
      ...(r() < 0.25 ? { instances: 1 + int(4) } : {}), ...(r() < 0.1 ? { capacity: 1 + int(500) } : {}), ...(r() < 0.15 ? { hitRate: r() } : {}),
      ...(r() < 0.12 ? { autoscale: { min: 1 + int(3), max: 2 + int(8), target: 0.3 + r() * 0.6, warmup: int(120) } } : {}),
    });
  const edges: GraphEdge[] = [];
  const m = int(count * 2 + 3);
  for (let i = 0; i < m; i++) {
    // sometimes a dangling id or a self loop on purpose
    const pick = () => (r() < 0.03 ? 'ghost' : nodes[int(nodes.length)].id);
    edges.push({ from: pick(), to: pick(), ...(r() < 0.3 ? { carries: (['read', 'write', 'upload', 'async', 'all'] as const)[int(5)] } : {}) });
  }
  const t = () => (r() < 0.25 ? 0 : Math.round(r() * r() * 3000));
  return { nodes, edges, traffic: { static: t(), read: t(), write: t(), upload: t() }, farMs: int(3) * 40 };
}

