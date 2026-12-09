/* Design schema v1 (core/schema.ts): board ↔ design, old saves, validation and the JSON file. */
import { describe, expect, it } from 'vitest';
import { USECASES, builtinCatalog, customDef, type CustomComponent } from '@/core';
import { DESIGN_SCHEMA, fromBoard, fromJSON, migrate, missingCustom, toBoard, toJSON, validate, type BoardLike, type Design } from '@/core/schema.ts';

const board: BoardLike = {
  nodes: [
    { id: 'client', type: 'client', x: 40, y: 240 },
    { id: 'a1', type: 'app', x: 300, y: 240, label: 'Order API' },
    { id: 'a2', type: 'app', x: 300, y: 420 },
    { id: 'd1', type: 'db', x: 560, y: 240 },
    { id: 'r1', type: 'replica', x: 820, y: 240 },
  ],
  edges: [
    { from: 'client', to: 'a1' },
    { from: 'a1', to: 'd1' },
    { from: 'd1', to: 'r1' },
    { from: 'a1', to: 'a2' },
  ],
  stickies: [
    { id: 's1', kind: 'rect', x: 260, y: 200, w: 340, h: 120, text: 'Order Service' },
    { id: 's2', x: 40, y: 40, text: 'ملاحظة' },
  ],
};

const pg: CustomComponent = { id: 'xpg', label: 'Postgres', catId: 'database', base: 'db', cap: 300, cost: 90 };
const withPg = () => {
  const comp = builtinCatalog();
  comp.xpg = customDef(pg, comp);
  return comp;
};

describe('fromBoard', () => {
  const d = fromBoard(board);
  it('tags the file and keeps nodes with their positions and labels', () => {
    expect(d.schema).toBe(DESIGN_SCHEMA);
    expect(d.version).toBe(1);
    expect(d.nodes).toHaveLength(5);
    expect(d.nodes[1]).toEqual({ id: 'a1', type: 'app', x: 300, y: 240, label: 'Order API' });
  });
  it('gives every arrow its kind from the edge rules', () => {
    expect(d.edges).toEqual([
      { from: 'client', to: 'a1', kind: 'sync', protocol: 'HTTPS', auto: true },
      { from: 'a1', to: 'd1', kind: 'sync', protocol: 'SQL', auto: true },
      { from: 'd1', to: 'r1', kind: 'replication', protocol: 'Replication', auto: true },
      { from: 'a1', to: 'a2', kind: 'sync', protocol: 'HTTP API', auto: false },
    ]);
  });
  it('keeps a choice the student made on a decision arrow', () => {
    const b = { ...board, edges: [{ from: 'a1', to: 'a2', kind: 'async' as const, protocol: 'Event', auto: false }] };
    expect(fromBoard(b).edges[0]).toEqual({ from: 'a1', to: 'a2', kind: 'async', protocol: 'Event', auto: false });
  });
  it('splits stickies into frames and notes', () => {
    expect(d.frames).toEqual([{ id: 's1', x: 260, y: 200, w: 340, h: 120, text: 'Order Service' }]);
    expect(d.notes).toEqual([{ id: 's2', x: 40, y: 40, text: 'ملاحظة' }]);
  });
  it('drops arrows to missing nodes, repeated arrows, arrows to self and repeated node ids', () => {
    const b: BoardLike = {
      nodes: [...board.nodes, { id: 'a1', type: 'db' }],
      edges: [{ from: 'a1', to: 'd1' }, { from: 'a1', to: 'd1' }, { from: 'a1', to: 'a1' }, { from: 'a1', to: 'gone' }],
    };
    const out = fromBoard(b);
    expect(out.nodes).toHaveLength(5);
    expect(out.edges).toEqual([{ from: 'a1', to: 'd1', kind: 'sync', protocol: 'SQL', auto: true }]);
  });
  it('carries only the custom components the design uses', () => {
    const other: CustomComponent = { id: 'xother', label: 'Mongo', catId: 'database', base: 'db', cap: 1, cost: 1 };
    const b: BoardLike = { nodes: [{ id: 'p', type: 'xpg' }], edges: [] };
    const out = fromBoard(b, withPg(), [pg, other], 'My design');
    expect(out.custom).toEqual([pg]);
    expect(out.name).toBe('My design');
    expect(out.nodes[0]).toEqual({ id: 'p', type: 'xpg', x: 0, y: 0 });
  });
});

describe('toBoard', () => {
  it('turns frames and notes back into stickies; board → design → board keeps the board', () => {
    const back = toBoard(fromBoard(board));
    expect(back.nodes).toEqual(board.nodes);
    expect(back.edges.map(({ from, to }) => ({ from, to }))).toEqual(board.edges);
    expect(back.stickies).toEqual(board.stickies);
  });
});

describe('migrate', () => {
  it('converts an old sd2:playground save (extra keys ignored)', () => {
    const old = { layout: 'cards', nodes: board.nodes, edges: board.edges, stickies: board.stickies, traffic: { read: 10 }, mix: 'balanced' };
    const d = migrate(old) as Design;
    expect(d).toEqual(fromBoard(board));
    expect(validate(d)).toEqual([]);
  });
  it('every use case migrates into a valid design', () => {
    for (const u of USECASES) {
      const d = migrate({ nodes: u.nodes, edges: u.edges }) as Design;
      expect(validate(d), u.id).toEqual([]);
      expect(d.edges).toHaveLength(u.edges.length);
    }
  });
  it('returns a v1 design as is, and null for anything else', () => {
    const d = fromBoard(board);
    expect(migrate(d)).toBe(d);
    expect(migrate({ ...d, version: 2 })).toBeNull();
    expect(migrate('x')).toBeNull();
    expect(migrate({ edges: [] })).toBeNull();
  });
});

describe('validate', () => {
  const good = () => JSON.parse(toJSON(fromBoard(board))) as Design;
  it('a good design has no problems', () => {
    expect(validate(good())).toEqual([]);
  });
  it('refuses files that are not designs, or from a newer version', () => {
    expect(validate({ nodes: [] })).toEqual(['ده مش ملف design.']);
    expect(validate({ ...good(), version: 2 })).toEqual(['الملف ده من نسخة أحدث من الأداة.']);
    expect(validate({ ...good(), version: 'x' })).toEqual(['نسخة الملف مش معروفة.']);
  });
  it('reports missing lists', () => {
    const d = good() as Partial<Design>;
    delete d.frames;
    expect(validate(d)).toEqual(['الملف ناقصه "frames".']);
  });
  it('reports broken nodes, repeated ids and unknown components', () => {
    const d = good();
    d.nodes.push({ id: 'a1', type: 'app', x: 0, y: 0 }, { id: 'z', type: 'nope', x: 0, y: 0 });
    (d.nodes as unknown[]).push({ id: 'q', type: 'app', x: 'far' });
    expect(validate(d)).toEqual(['الـ node "a1" متكرر.', 'الـ component "nope" مش معروف.', 'الـ node رقم 8 ناقص أو غلط.']);
  });
  it('reports broken arrows', () => {
    const d = good();
    d.edges.push(
      { from: 'a1', to: 'ghost', kind: 'sync', protocol: 'HTTP', auto: true },
      { from: 'a1', to: 'd1', kind: 'sync', protocol: 'SQL', auto: true },
    );
    (d.edges as unknown[]).push({ from: 'd1', to: 'd1', kind: 'push', protocol: '', auto: 'yes' });
    expect(validate(d)).toEqual([
      'الوصلة رقم 5 رايحة لـ node مش موجود.',
      'الوصلة رقم 6 متكررة.',
      'الوصلة رقم 7 رايحة للـ node نفسه.',
      'الوصلة رقم 7: النوع لازم يبقى sync أو async أو replication.',
      'الوصلة رقم 7: الـ protocol ناقص.',
      'الوصلة رقم 7: "auto" لازم يبقى true أو false.',
    ]);
  });
  it('reports broken frames, notes and custom components', () => {
    const d = good();
    (d.frames as unknown[]).push({ id: 'f', x: 0, y: 0 });
    (d.notes as unknown[]).push({ x: 0, y: 0, text: '' });
    (d.custom as unknown[]).push({ id: 'xbad', label: 'Bad', catId: 'nowhere', base: 'db', cap: 1, cost: 1 });
    expect(validate(d)).toEqual(['الـ custom component رقم 1 ناقص أو غلط.', 'الإطار رقم 2 ناقص أو غلط.', 'الملاحظة رقم 2 ناقصة أو غلط.']);
  });
  it('a custom component in the file makes its nodes known', () => {
    const d = fromBoard({ nodes: [{ id: 'p', type: 'xpg' }], edges: [] }, withPg(), [pg]);
    expect(validate(d)).toEqual([]); // the built-in catalog doesn't know xpg, the file does
    expect(validate({ ...d, custom: [] })).toEqual(['الـ component "xpg" مش معروف.']);
  });
});

describe('the JSON file', () => {
  it('export then import gives back the same design', () => {
    const d = fromBoard(board, builtinCatalog(), [], 'Orders');
    const r = fromJSON(toJSON(d));
    expect(r).toEqual({ ok: true, design: d });
  });
  it('imports an old save too', () => {
    const r = fromJSON(JSON.stringify({ nodes: board.nodes, edges: board.edges }));
    expect(r.ok && r.design.edges[1].protocol).toBe('SQL');
  });
  it('explains what is wrong', () => {
    expect(fromJSON('{nope')).toEqual({ ok: false, errors: ['الملف مش JSON سليم.'] });
    expect(fromJSON('[1,2]')).toEqual({ ok: false, errors: ['ده مش ملف design.'] });
    expect(fromJSON(JSON.stringify({ nodes: [{ id: 'z', type: 'nope' }], edges: [] }))).toEqual({
      ok: false,
      errors: ['الـ component "nope" مش معروف.'],
    });
  });
  it('lists the custom components this machine lacks', () => {
    const d = fromBoard({ nodes: [{ id: 'p', type: 'xpg' }], edges: [] }, withPg(), [pg]);
    expect(missingCustom(d, builtinCatalog())).toEqual([pg]);
    expect(missingCustom(d, withPg())).toEqual([]);
  });
});
