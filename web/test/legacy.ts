/*
 * Loads the legacy vanilla-JS game logic (legacy/js/data.js, legacy/js/engine.js, legacy/js/usecases.js) into a Node VM, exactly as the
 * browser would (IIFEs attaching to globalThis.SD), with a stub localStorage. Used only by the parity tests.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = fileURLToPath(new URL('../../legacy/', import.meta.url));
const FILES = ['js/data.js', 'js/engine.js', 'js/usecases.js'];

export class MemoryStorage {
  data = new Map<string, string>();
  constructor(init: Record<string, string> = {}) {
    for (const [k, v] of Object.entries(init)) this.data.set(k, v);
  }
  getItem(key: string): string | null { return this.data.has(key) ? (this.data.get(key) as string) : null; }
  setItem(key: string, value: string): void { this.data.set(key, String(value)); }
  removeItem(key: string): void { this.data.delete(key); }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type LegacySD = any;

/**
 * A fresh legacy `SD` per call. The script runs in this realm (runInThisContext) so outputs compare cleanly with
 * toEqual (same Array/Set/Object prototypes); the global is set up and torn down around the run.
 */
export function loadLegacy(storage: MemoryStorage = new MemoryStorage()): LegacySD {
  const g = globalThis as Record<string, unknown>;
  const prevSD = g.SD;
  const prevLS = g.localStorage;
  delete g.SD;
  g.localStorage = storage;
  try {
    for (const f of FILES) vm.runInThisContext(readFileSync(ROOT + f, 'utf8'), { filename: f });
    return g.SD;
  } finally {
    if (prevSD === undefined) delete g.SD; else g.SD = prevSD;
    if (prevLS === undefined) delete g.localStorage; else g.localStorage = prevLS;
  }
}

/** Run fn with globalThis.localStorage set (legacy saveCustom/deleteCustom look it up at call time). */
export function withStorage<T>(storage: MemoryStorage, fn: () => T): T {
  const g = globalThis as Record<string, unknown>;
  const prev = g.localStorage;
  g.localStorage = storage;
  try { return fn(); } finally { if (prev === undefined) delete g.localStorage; else g.localStorage = prev; }
}

export const legacySource = (f: string) => readFileSync(ROOT + f, 'utf8');

type UcEdge = { from: string; to: string };
type UcLike = { nodes: { id: string; type: string }[]; edges: UcEdge[] };
/**
 * The one deliberate difference from legacy in the use cases (React only): cache-aside. Every Cache → Database /
 * Replica arrow is dropped, each app server that used the cache gets its own arrow to that store instead, and the
 * database gets an arrow to each replica (replication).
 * Returns the legacy use case rewritten that way, edges sorted (compare with `sortedEdges` of the React one).
 */
export function cacheAside<U extends UcLike>(u: U): U {
  const type = new Map(u.nodes.map((n) => [n.id, n.type]));
  const isStore = (id: string) => type.get(id) === 'db' || type.get(id) === 'replica';
  const viaCache = u.edges.filter((e) => type.get(e.from) === 'cache' && isStore(e.to));
  const edges = u.edges.filter((e) => !viaCache.includes(e));
  for (const ce of viaCache) {
    for (const e of u.edges) {
      if (e.to === ce.from && type.get(e.from) === 'app' && !edges.some((x) => x.from === e.from && x.to === ce.to)) edges.push({ from: e.from, to: ce.to });
    }
  }
  // replication: the database streams its changes to every replica
  const dbs = u.nodes.filter((n) => n.type === 'db'), reps = u.nodes.filter((n) => n.type === 'replica');
  for (const d of dbs) for (const r of reps) if (!edges.some((x) => x.from === d.id && x.to === r.id)) edges.push({ from: d.id, to: r.id });
  return { ...u, edges: sortedEdges(edges) };
}
export const sortedEdges = (edges: UcEdge[]) => [...edges].sort((a, b) => (a.from + '>' + a.to).localeCompare(b.from + '>' + b.to));
