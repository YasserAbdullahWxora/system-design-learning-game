/*
 * R5: many boards and their versions over a key/value storage, and the design as an SVG picture.
 */
import { describe, expect, it } from 'vitest';
import {
  AUTO_EVERY, BOARDS_KEY, MAX_AUTO, boardKey, clock, fileSlug, fromBoard, memoryStorage, openBoards, toSVG,
  uniqueName, versionsKey, whenLabel, type BoardData,
} from '@/core';

const MIN = 60 * 1000;
/** A storage, a clock we move by hand and ids b1, b2… */
function setup(first: BoardData = { nodes: [{ id: 'client', type: 'client' }] }) {
  const st = memoryStorage();
  const clockAt = { t: new Date(2026, 11, 9, 15, 40).getTime() };
  let i = 0;
  const open = () => openBoards(st, () => first, { now: () => clockAt.t, genId: () => 'b' + ++i });
  return { st, clockAt, open, boards: open() };
}
const board = (n: number): BoardData => ({ nodes: Array.from({ length: n }, (_, k) => ({ id: 'n' + k, type: 'app' })) });

describe('openBoards', () => {
  it('the first time, makes one board out of the old save', () => {
    const { st, boards } = setup({ nodes: [{ id: 'client', type: 'client' }, { id: 'a', type: 'app' }] });
    expect(boards.list()).toHaveLength(1);
    expect(boards.current.name).toBe('بورد 1');
    expect(boards.load()).toEqual({ nodes: [{ id: 'client', type: 'client' }, { id: 'a', type: 'app' }] });
    expect(JSON.parse(st.getItem(BOARDS_KEY)!)).toMatchObject({ v: 1, current: boards.current.id });
  });
  it('reads the list back the next time, and does not ask for the old save again', () => {
    const { st, boards } = setup();
    boards.create(board(2), 'Chat app');
    let asked = false;
    const again = openBoards(st, () => ((asked = true), {}));
    expect(asked).toBe(false);
    expect(again.list().map((b) => b.name).sort()).toEqual(['Chat app', 'بورد 1']);
    expect(again.current.name).toBe('Chat app');
  });
  it('a broken list starts over from the old save', () => {
    const st = memoryStorage();
    st.setItem(BOARDS_KEY, '{nope');
    const b = openBoards(st, () => board(1));
    expect(b.list()).toHaveLength(1);
    expect(b.load()).toEqual(board(1));
  });
  it('works with no storage at all (in memory)', () => {
    const b = openBoards(null, () => board(1));
    expect(b.save(board(2))).toBe(true);
    expect(b.load()).toEqual(board(2));
  });
});

describe('boards: new, copy, rename, delete, switch', () => {
  it('a new board becomes the current one, with a free name', () => {
    const { boards } = setup();
    const b = boards.create(board(0));
    expect(b.name).toBe('بورد 2');
    expect(boards.current.id).toBe(b.id);
    expect(boards.create(board(0), 'بورد 2').name).toBe('بورد 2 2');
  });
  it('a copy has the same board, its own name, and no versions', () => {
    const { boards } = setup();
    boards.save(board(3));
    const src = boards.current;
    const cp = boards.duplicate(src.id);
    expect(cp.name).toBe('بورد 1 (نسخة)');
    expect(boards.load(cp.id)).toEqual(board(3));
    expect(boards.versions(cp.id)).toEqual([]);
    expect(boards.duplicate(src.id).name).toBe('بورد 1 (نسخة) 2');
  });
  it('rename refuses an empty name', () => {
    const { boards } = setup();
    expect(boards.rename(boards.current.id, '  Shop v2 ')).toBe(true);
    expect(boards.current.name).toBe('Shop v2');
    expect(boards.rename(boards.current.id, '   ')).toBe(false);
    expect(boards.rename('nope', 'x')).toBe(false);
  });
  it('delete removes the board and its versions; the last board stays', () => {
    const { st, clockAt, boards } = setup();
    const first = boards.current.id;
    expect(boards.remove(first)).toBe(false);
    clockAt.t += MIN;
    const b = boards.create(board(1));
    boards.save(board(2));
    expect(boards.remove(b.id)).toBe(true);
    expect(boards.current.id).toBe(first);
    expect(st.getItem(boardKey(b.id))).toBeNull();
    expect(st.getItem(versionsKey(b.id))).toBeNull();
  });
  it('switching gives that board back; the list shows the one edited last first', () => {
    const { clockAt, boards } = setup();
    const a = boards.current.id;
    clockAt.t += MIN;
    const b = boards.create(board(5)).id;
    expect(boards.switchTo(a)).toEqual({ nodes: [{ id: 'client', type: 'client' }] });
    expect(boards.list().map((x) => x.id)).toEqual([b, a]);
    clockAt.t += MIN;
    boards.save(board(1));
    expect(boards.list().map((x) => x.id)).toEqual([a, b]);
    expect(boards.switchTo(b)).toEqual(board(5));
  });
  it('saving the same board again changes nothing', () => {
    const { clockAt, boards } = setup();
    expect(boards.save(board(1))).toBe(true);
    const at = boards.current.updated;
    clockAt.t += MIN;
    expect(boards.save(board(1))).toBe(false);
    expect(boards.current.updated).toBe(at);
  });
  it('load gives a copy: changing it does not touch the save', () => {
    const { boards } = setup();
    const d = boards.load() as { nodes: unknown[] };
    d.nodes.push({ id: 'x' });
    expect(boards.load()).toEqual({ nodes: [{ id: 'client', type: 'client' }] });
  });
});

describe('versions', () => {
  it('one is saved on its own at the first change, then at most every AUTO_EVERY', () => {
    const { clockAt, boards } = setup();
    boards.save(board(1));
    clockAt.t += 3 * MIN;
    boards.save(board(2));
    expect(boards.versions().map((v) => (v.data.nodes as unknown[]).length)).toEqual([1]);
    clockAt.t += AUTO_EVERY;
    boards.save(board(3));
    expect(boards.versions().map((v) => (v.data.nodes as unknown[]).length)).toEqual([3, 1]);
  });
  it('keeps the newest MAX_AUTO of those, and every named one', () => {
    const { clockAt, boards } = setup();
    boards.save(board(0));
    expect(boards.nameVersion('قبل الـ cache')!.name).toBe('قبل الـ cache');
    for (let i = 1; i <= MAX_AUTO + 5; i++) {
      clockAt.t += AUTO_EVERY;
      boards.save(board(i));
    }
    const v = boards.versions();
    expect(v.filter((x) => !x.name)).toHaveLength(MAX_AUTO);
    expect(v.some((x) => x.name === 'قبل الـ cache')).toBe(true);
    expect(boards.nameVersion('  ')).toBeNull();
  });
  it('restoring gives that version back and keeps what was on the board as a version first', () => {
    const { clockAt, boards } = setup();
    boards.save(board(1));
    const v1 = boards.versions()[0];
    clockAt.t += MIN;
    boards.save(board(7)); // not a version yet (less than AUTO_EVERY)
    expect(boards.restore(v1.id)).toEqual(board(1));
    expect(boards.versions().map((v) => (v.data.nodes as unknown[]).length)).toEqual([7, 1]);
    expect(boards.restore('nope')).toBeNull();
  });
});

describe('names and times', () => {
  it('uniqueName', () => {
    expect(uniqueName('Shop', [])).toBe('Shop');
    expect(uniqueName('Shop', ['Shop', 'Shop 2'])).toBe('Shop 3');
  });
  it('clock', () => {
    expect(clock(new Date(2026, 0, 1, 15, 40))).toBe('3:40م');
    expect(clock(new Date(2026, 0, 1, 9, 5))).toBe('9:05ص');
    expect(clock(new Date(2026, 0, 1, 0, 0))).toBe('12:00ص');
  });
  it('whenLabel', () => {
    const now = new Date(2026, 11, 9, 15, 40).getTime();
    expect(whenLabel(now - 20 * 1000, now)).toBe('دلوقتي');
    expect(whenLabel(now - MIN, now)).toBe('من دقيقة');
    expect(whenLabel(now - 2 * MIN, now)).toBe('من دقيقتين');
    expect(whenLabel(now - 5 * MIN, now)).toBe('من 5 دقايق');
    expect(whenLabel(now - 25 * MIN, now)).toBe('من 25 دقيقة');
    expect(whenLabel(new Date(2026, 11, 9, 11, 2).getTime(), now)).toBe('النهارده 11:02ص');
    expect(whenLabel(new Date(2026, 11, 8, 23, 0).getTime(), now)).toBe('امبارح');
    expect(whenLabel(new Date(2026, 11, 7, 10, 0).getTime(), now)).toBe('من يومين');
    expect(whenLabel(new Date(2026, 11, 5, 10, 0).getTime(), now)).toBe('من 4 أيام');
    expect(whenLabel(new Date(2026, 10, 20, 10, 0).getTime(), now)).toBe('20/11');
  });
  it('fileSlug', () => {
    expect(fileSlug('Shop v2')).toBe('shop-v2');
    expect(fileSlug('  تصميم الشات!  ')).toBe('تصميم-الشات');
    expect(fileSlug('***')).toBe('system-design');
  });
});

describe('toSVG', () => {
  const design = fromBoard({
    nodes: [
      { id: 'client', type: 'client', x: 40, y: 200 }, { id: 'a', type: 'app', x: 300, y: 200 },
      { id: 'd', type: 'db', x: 560, y: 200 }, { id: 'q', type: 'queue', x: 300, y: 400, visualOnly: true },
      { id: 'x', type: 'thirdparty', x: 560, y: 400 },
    ],
    edges: [{ from: 'client', to: 'a' }, { from: 'a', to: 'd' }, { from: 'a', to: 'x' }],
    stickies: [
      { id: 's1', kind: 'rect', x: 270, y: 160, w: 480, h: 140, text: 'Order <Service>' },
      { id: 's2', x: 40, y: 500, text: 'الـ index بيتأخر\nثانيتين' },
    ],
  }, undefined, [], 'Shop v2');
  const svg = toSVG(design);

  it('is one SVG document with a title', () => {
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect(svg.endsWith('</svg>')).toBe(true);
    expect(svg).toContain('<title>Shop v2</title>');
  });
  it('draws every component as a card, a «رسم بس» one faded and dashed', () => {
    expect(svg.match(/<g class="sd-node/g)).toHaveLength(5);
    expect(svg).toContain('App Server');
    expect(svg).toContain('<g class="sd-node visual" data-id="q" opacity="0.55">');
    expect(svg).toContain('رسم بس');
  });
  it('draws every arrow, with the word only where the board shows one', () => {
    expect(svg.match(/<line class="sd-edge"/g)).toHaveLength(3);
    expect(svg).toContain('HTTP API · sync'); // App → 3rd party: a design decision
    expect(svg).not.toContain('>SQL<'); // App → Database: obvious, no word
  });
  it('draws the frame with what it owns, and the note line by line', () => {
    expect(svg).toContain('Order &lt;Service&gt;');
    expect(svg).toMatch(/<text class="sd-owns"[^>]*><tspan[^>]*>owns<\/tspan> App Server · Database<\/text>/);
    expect(svg).toContain('>الـ index بيتأخر</text>');
    expect(svg).toContain('>ثانيتين</text>');
  });
  it('the picture covers everything, frame titles included', () => {
    const [x, y, w, h] = svg.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
    expect(x).toBeLessThanOrEqual(40 - 40);
    expect(y).toBeLessThanOrEqual(160 - 26 - 40);
    expect(x + w).toBeGreaterThanOrEqual(750 + 40);
    expect(y + h).toBeGreaterThan(540);
  });
  it('an empty design is still a picture', () => {
    const e = toSVG(fromBoard({ nodes: [], edges: [] }));
    expect(e).toMatch(/^<svg[^>]+viewBox="-40 -40 240 138"/);
  });
  it('the same design gives the same picture', () => {
    expect(toSVG(design)).toBe(svg);
  });
});
