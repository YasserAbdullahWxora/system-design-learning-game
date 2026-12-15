/*
 * D4 + D5: Mermaid in and out (round trip), draw.io and Excalidraw in, junk files give a clear error.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ImportError, USECASES, builtinCatalog, matchComponent, parseDiagram, parseDrawio, parseExcalidraw, parseMermaid, toMermaid, type ComponentCatalog } from '@/core';

const catalog: ComponentCatalog = { ...builtinCatalog(), cust1: { label: 'Auth Service', en: 'Auth Service', cost: 10, cap: 100, icon: 'app', cat: 'compute', unlock: null, desc: '', base: 'app', custom: true } };
const fixture = (n: string) => readFileSync(new URL('./fixtures/' + n, import.meta.url), 'utf8');
/** What a round trip must keep: ids, types, names, «رسم بس» and the arrows. */
const shape = (g: { nodes: { id: string; type: string; label?: string; visualOnly?: boolean }[]; edges: { from: string; to: string; kind?: string; protocol?: string; auto?: boolean }[] }) => ({
  nodes: g.nodes.map((n) => ({ id: n.id, type: n.type, label: n.label || catalog[n.type]?.label, visualOnly: !!n.visualOnly })).sort((a, b) => a.id.localeCompare(b.id)),
  edges: g.edges.map((e) => `${e.from}>${e.to}:${e.auto === false ? (e.kind ?? '') + '/' + (e.protocol ?? '') : '-'}`).sort(),
});

describe('matchComponent', () => {
  it('finds a component by its names and by well-known aliases', () => {
    expect(matchComponent('Database', catalog)).toBe('db');
    expect(matchComponent('  Load-Balancer ', catalog)).toBe('lb');
    expect(matchComponent('المستخدم', catalog)).toBe('client');
    expect(matchComponent('Redis', catalog)).toBe('cache');
    expect(matchComponent('Kafka', catalog)).toBe('queue');
    expect(matchComponent('Auth Service', catalog)).toBe('cust1');
    expect(matchComponent('Checkout', catalog)).toBeNull();
    expect(matchComponent('', catalog)).toBeNull();
  });
});

describe('parseMermaid', () => {
  it('labels that name a component become components, the rest are «رسم بس» shapes', () => {
    const d = parseMermaid(`flowchart LR
      U[User] --> A[App Server]
      A --> D[(Database)]
      A -.-> Q([Billing Gateway])
      A --> C{{Redis}}`, catalog);
    const by = Object.fromEntries(d.nodes.map((n) => [n.id, n]));
    expect(by.U).toBeUndefined(); // the user is always `client`
    expect(by.client.type).toBe('client');
    expect(by.A).toMatchObject({ type: 'app' });
    expect(by.A.visualOnly).toBeUndefined();
    expect(by.D.type).toBe('db');
    expect(by.C.type).toBe('cache');
    expect(by.Q).toMatchObject({ type: 'app', visualOnly: true, label: 'Billing Gateway' });
    expect(d.edges.map((e) => e.from + '>' + e.to)).toEqual(['client>A', 'A>D', 'A>Q', 'A>C']);
    expect(d.edges.find((e) => e.to === 'Q')?.kind).toBe('async');
    expect(d.nodes.every((n) => Number.isFinite(n.x) && Number.isFinite(n.y))).toBe(true);
  });
  it('handles chains, groups with &, comments, subgraphs, edge text and semicolons', () => {
    const d = parseMermaid(`graph TD
      %% a comment
      subgraph back
        A[Cache] & B[Worker] --> C[Queue]
      end
      C -- "gRPC" --> D[Database]; D ==>|HTTP API| E[Replica] --> F["Name; with semi"]`, catalog);
    expect(d.nodes.map((n) => n.id)).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
    expect(d.edges.map((e) => e.from + '>' + e.to)).toEqual(['A>C', 'B>C', 'C>D', 'D>E', 'E>F']);
    expect(d.edges[2]).toMatchObject({ protocol: 'gRPC', auto: false });
    expect(d.edges[3]).toMatchObject({ kind: 'replication', protocol: 'HTTP API', auto: false });
    expect(d.nodes[5].label).toBe('Name; with semi');
  });
  it('a lone user node and ids with a hyphen work', () => {
    const d = parseMermaid('flowchart LR\n my-node --> other-node', catalog);
    expect(d.nodes.map((n) => n.id)).toEqual(['my-node', 'other-node']);
    expect(d.edges).toHaveLength(1);
  });
  it('a second user shape stays a plain shape', () => {
    const d = parseMermaid('flowchart LR\n A[User] --> B[App]\n C[Client] --> B', catalog);
    expect(d.nodes.filter((n) => n.type === 'client')).toHaveLength(1);
    expect(d.nodes.find((n) => n.id === 'C')?.visualOnly).toBe(true);
  });
  it('says clearly what is wrong', () => {
    expect(() => parseMermaid('hello there', catalog)).toThrow(ImportError);
    expect(() => parseMermaid('sequenceDiagram\n A->>B: hi', catalog)).toThrow(/flowchart/);
    expect(() => parseMermaid('flowchart LR', catalog)).toThrow(/فاضي/);
  });
});

describe('Mermaid round trip', () => {
  const round = (g: Parameters<typeof toMermaid>[0]) => parseMermaid(toMermaid(g, catalog), catalog);
  it('a custom board comes back the same', () => {
    const g = {
      nodes: [
        { id: 'client', type: 'client' },
        { id: 'n1', type: 'app' },
        { id: 'n2', type: 'app', label: 'Auth "v2"; main' },
        { id: 'n3', type: 'cust1', label: 'Auth Service' },
        { id: 'n4', type: 'db', label: 'Orders DB' },
        { id: 'n5', type: 'cache', visualOnly: true },
        { id: 'n6', type: 'app', label: 'Legacy box', visualOnly: true },
        { id: 'n7', type: 'app', label: 'App Server', visualOnly: true },
      ],
      edges: [
        { from: 'client', to: 'n1' },
        { from: 'n1', to: 'n2', kind: 'sync' as const, protocol: 'gRPC', auto: false },
        { from: 'n2', to: 'n4', kind: 'async' as const, protocol: 'Event', auto: false },
        { from: 'n4', to: 'n5', kind: 'replication' as const, protocol: 'Replicate', auto: false },
        { from: 'n1', to: 'n3' },
        { from: 'n3', to: 'n6' },
      ],
    };
    expect(shape(round(g))).toEqual(shape(g));
  });
  it('every use case comes back the same', () => {
    for (const u of USECASES) {
      const g = { nodes: u.nodes, edges: u.edges };
      expect(shape(round(g)), u.id).toEqual(shape(g));
    }
  });
  it('the text is a normal flowchart', () => {
    const text = toMermaid({ nodes: [{ id: 'client', type: 'client' }, { id: 'n1', type: 'db' }], edges: [{ from: 'client', to: 'n1' }] }, catalog);
    expect(text.startsWith('flowchart LR\n')).toBe(true);
    expect(text).toContain('client --> n1');
  });
});

describe('parseDrawio', () => {
  it('shapes come as «رسم بس» (the user excepted), arrows by source and target', async () => {
    const d = await parseDrawio(fixture('shop.drawio'), catalog);
    expect(d.nodes).toHaveLength(3);
    const user = d.nodes.find((n) => n.type === 'client')!;
    expect(user.id).toBe('client');
    const svc = d.nodes.find((n) => n.label === 'Checkout Service')!;
    expect(svc).toMatchObject({ visualOnly: true, type: 'app' });
    const redis = d.nodes.find((n) => n.label === 'Redis')!;
    expect(redis.visualOnly).toBe(true); // not turned into a cache: the student chooses
    expect(d.edges).toEqual([{ from: 'client', to: svc.id }, { from: svc.id, to: redis.id, kind: 'async' }]);
    expect(d.skipped).toBeGreaterThanOrEqual(2); // the dangling arrow and the arrow's label
    expect(Math.min(...d.nodes.map((n) => n.x))).toBe(24);
    expect(user.x).toBeLessThan(svc.x);
  });
  it('junk gives a clear error', async () => {
    await expect(parseDrawio('<mxfile></mxfile>', catalog)).rejects.toThrow(/draw\.io/);
    await expect(parseDrawio('<mxfile><diagram>%%%not-base64%%%</diagram></mxfile>', catalog)).rejects.toBeInstanceOf(ImportError);
  });
  it('reads the compressed form', async () => {
    const xml = '<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="a" value="Box" vertex="1" parent="1"><mxGeometry x="0" y="0" width="1" height="1" as="geometry"/></mxCell></root></mxGraphModel>';
    const raw = new Blob([encodeURIComponent(xml)]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    const b64 = Buffer.from(await new Response(raw).arrayBuffer()).toString('base64');
    const d = await parseDrawio(`<mxfile><diagram id="x">${b64}</diagram></mxfile>`, catalog);
    expect(d.nodes[0]).toMatchObject({ label: 'Box', visualOnly: true });
  });
});

describe('parseExcalidraw', () => {
  it('shapes with their text, bound and unbound arrows, deleted things left out', () => {
    const d = parseExcalidraw(fixture('shop.excalidraw'), catalog);
    expect(d.nodes).toHaveLength(3);
    expect(d.nodes.find((n) => n.type === 'client')).toBeTruthy();
    const pay = d.nodes.find((n) => n.label === 'Payments API')!;
    const audit = d.nodes.find((n) => n.label === 'Audit')!; // loose text inside a shape
    expect(pay.visualOnly && audit.visualOnly).toBe(true);
    // a1 is bound; a2 starts inside Payments and ends inside Audit; a3 touches nothing
    expect(d.edges).toEqual([{ from: 'client', to: pay.id }, { from: pay.id, to: audit.id }]);
    expect(d.skipped).toBe(1);
  });
  it('junk gives a clear error', () => {
    expect(() => parseExcalidraw('not json', catalog)).toThrow(/JSON/);
    expect(() => parseExcalidraw('{"hello":1}', catalog)).toThrow(/Excalidraw/);
    expect(() => parseExcalidraw('{"elements":[]}', catalog)).toThrow(ImportError);
    expect(() => parseExcalidraw('{"elements":[null,3,"x",{"type":5}]}', catalog)).toThrow(ImportError);
  });
});

describe('parseDiagram', () => {
  it('picks the parser from the text', async () => {
    expect((await parseDiagram('flowchart LR\n A --> B', catalog)).source).toBe('mermaid');
    expect((await parseDiagram(fixture('shop.drawio'), catalog)).source).toBe('drawio');
    expect((await parseDiagram(fixture('shop.excalidraw'), catalog)).source).toBe('excalidraw');
  });
  it('never throws anything but ImportError on junk', async () => {
    for (const junk of ['', '   ', '<html></html>', '<svg/>', '[1,2,3]', 'PK\u0003\u0004\u0000\u0000', '\u0000\u0001', '{', 'A --> ', '-->', '[[[', '<mxCell']) {
      await expect(parseDiagram(junk, catalog), JSON.stringify(junk)).rejects.toBeInstanceOf(ImportError);
    }
  });
});

describe('E-Wallet style Mermaid (plain, hand-written)', () => {
  const text = `flowchart LR
    User([User / Merchant]) --> App[Mobile App]
    App --> API[Wallet API]
    API --> DB[(Ledger store)]
    API --> Queue[Queue - Outbox]
    Queue --> Worker[Worker: batch, retry]
    Cron[Reconciliation Cron Daily] --> DB
    subgraph EXT[External / Black Box]
        Bank[Bank API]
        ATM[ATM / Branch]
    end
    Worker --> Bank --> ATM`;
  it('names a component by a specific word, a cylinder is a Database, and Mobile App is not a second user', () => {
    const d = parseMermaid(text, catalog);
    const by = Object.fromEntries(d.nodes.map((n) => [n.id, n]));
    expect(by.client.label).toBe('User / Merchant');
    expect(by.App.type).toBe('frontend');
    expect(by.DB.type).toBe('db');
    expect(by.Queue.type).toBe('queue');
    expect(by.Worker.type).toBe('worker');
    expect(by.Cron.type).toBe('cron');
    expect(by.Bank).toMatchObject({ type: 'app', visualOnly: true });
    expect(by.API).toMatchObject({ visualOnly: true });
  });
  it('a subgraph becomes a frame around its nodes', () => {
    const d = parseMermaid(text, catalog);
    expect(d.frames).toHaveLength(1);
    const f = d.frames![0];
    expect(f.text).toBe('External / Black Box');
    for (const id of ['Bank', 'ATM']) {
      const n = d.nodes.find((x) => x.id === id)!;
      expect(n.x).toBeGreaterThanOrEqual(f.x);
      expect(n.x + 160).toBeLessThanOrEqual(f.x + f.w);
      expect(n.y).toBeGreaterThanOrEqual(f.y);
      expect(n.y + 58).toBeLessThanOrEqual(f.y + f.h);
    }
  });
});

describe('toMermaid keeps place, copies and frames', () => {
  const g = {
    nodes: [
      { id: 'client', type: 'client', x: 40, y: 100 },
      { id: 'api', type: 'app', label: 'Wallet API', x: 300, y: 100, instances: 3 },
      { id: 'bank', type: 'thirdparty', label: 'Bank API', x: 700, y: 100 },
    ],
    edges: [{ from: 'client', to: 'api' }, { from: 'api', to: 'bank' }],
    stickies: [{ id: 's1', kind: 'rect', x: 660, y: 40, w: 260, h: 200, text: 'External' }],
  };
  it('round trips positions, instances and the frame', () => {
    const d = parseMermaid(toMermaid(g, catalog), catalog);
    const by = Object.fromEntries(d.nodes.map((n) => [n.id, n]));
    expect(by.api.instances).toBe(3);
    expect(by.bank.x - by.api.x).toBe(400);
    expect(by.bank.y).toBe(by.api.y);
    expect(d.frames).toHaveLength(1);
    expect(d.frames![0]).toMatchObject({ text: 'External', w: 260, h: 200 });
    expect(d.frames![0].x - by.bank.x).toBe(-40);
  });
});

describe('layout with subgraphs', () => {
  it('a frame holds its own nodes and nobody else', () => {
    const d = parseMermaid(`flowchart LR
      U[User] --> A[App Server] --> Q[Queue] --> W[Worker]
      A --> D[(Database)]
      subgraph EXT[External]
        X[Bank API] --> Y[Account]
        Z[ATM]
      end
      W --> X
      Y --> Z
      D --> W`, catalog);
    const f = d.frames![0];
    const inside = (n: { x: number; y: number }) => n.x >= f.x && n.x + 160 <= f.x + f.w && n.y >= f.y && n.y + 58 <= f.y + f.h;
    const mine = new Set(['X', 'Y', 'Z']);
    for (const n of d.nodes) expect(inside(n), n.id).toBe(mine.has(n.id));
  });
});

describe('names and notes round-trip', () => {
  it('keeps the name a card was given and the note on it', () => {
    const g = {
      nodes: [
        { id: 'client', type: 'client', x: 40, y: 100 },
        { id: 'a', type: 'thirdparty', label: 'Bank API', note: 'external: debit first, then cash out', x: 300, y: 100 },
        { id: 'b', type: 'thirdparty', label: 'ATM / Branch', x: 600, y: 100 },
        { id: 'c', type: 'db', note: 'x\ny', x: 900, y: 100 },
      ],
      edges: [{ from: 'client', to: 'a' }, { from: 'a', to: 'b' }, { from: 'b', to: 'c' }],
    };
    const text = toMermaid(g, catalog);
    expect(text).toMatch(/%% sdn a external: debit first, then cash out/);
    const d = parseMermaid(text, catalog);
    const by = Object.fromEntries(d.nodes.map((n) => [n.id, n]));
    expect(by.a).toMatchObject({ label: 'Bank API', note: 'external: debit first, then cash out' });
    expect(by.b.label).toBe('ATM / Branch');
    expect(by.b.note).toBeUndefined();
    expect(by.c.note).toBe('x y');
  });
});
