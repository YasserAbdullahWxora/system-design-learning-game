/*
 * Templates: a use case is a full template (B1: drawing, requirements, «تقدير» numbers), with a brief (B2), the student's own
 * (B5), and a gallery that searches and filters (B7).
 */
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_REQUIREMENTS, TEMPLATES, TEMPLATES_KEY, USECASES, allTemplates, briefNumbers, estimate, filterTemplates, makeTemplate,
  memoryStorage, readTemplates, requirementChoices, templateRequirements, templateSize, writeTemplates, type Requirement,
} from '@/core';

describe('built-in templates (B1, B2)', () => {
  it('ten of them: the five legacy use cases first, then the five new ones', () => {
    expect(TEMPLATES.map((t) => t.id)).toEqual(['blog', 'shortener', 'feed', 'video', 'shop', 'chat', 'payments', 'search', 'notifications', 'ride']);
    expect(TEMPLATES.slice(0, 5).map((t) => t.nodes)).toEqual(USECASES.map((u) => u.nodes));
  });

  it('every one has the drawing, requirements with a target, its own estimate and a brief', () => {
    for (const t of TEMPLATES) {
      expect(t.nodes.length).toBeGreaterThan(2);
      expect(t.requirements.length).toBeGreaterThanOrEqual(3);
      expect(t.requirements).not.toBe(DEFAULT_REQUIREMENTS);
      expect(t.brief.functional.length).toBeGreaterThanOrEqual(2);
      expect(t.brief.nonFunctional.length).toBeGreaterThanOrEqual(2);
      const e = estimate(t.estimate);
      expect(e.peakTotal).toBeGreaterThan(0);
      expect(Number.isFinite(e.storage.total)).toBe(true);
    }
  });

  it('the estimates differ, so opening another template changes the numbers', () => {
    expect(new Set(TEMPLATES.map((t) => JSON.stringify(t.estimate))).size).toBe(TEMPLATES.length);
  });

  it('the brief gives the scale and the read / write ratio from the estimate', () => {
    const shortener = briefNumbers(TEMPLATES.find((t) => t.id === 'shortener')!);
    expect(shortener.scale).toContain('1M');
    expect(shortener.readWrite).toContain('30 : 1');
    const payments = briefNumbers(TEMPLATES.find((t) => t.id === 'payments')!);
    expect(payments.readWrite).toContain('3 : 1');
    const ride = briefNumbers(TEMPLATES.find((t) => t.id === 'ride')!);
    expect(ride.readWrite).toContain('1 : 2'); // location writes outnumber the reads
  });

  it('size comes from the daily users', () => {
    const size = (id: string) => templateSize(TEMPLATES.find((t) => t.id === id)!);
    expect(size('blog')).toBe('small');
    expect(size('shop')).toBe('medium');
    expect(size('chat')).toBe('large');
  });
});

describe('the student\'s own templates (B5)', () => {
  const board = {
    title: '  متجري ', level: 'سهل', pattern: 'read-heavy' as const, desc: 'تجربة',
    nodes: [{ id: 'client', type: 'client', x: 0, y: 0 }, { id: 'a1', type: 'app', x: 100, y: 0 }],
    edges: [{ from: 'client', to: 'a1' }],
    traffic: { static: 1, read: 2, write: 3, upload: 4 }, farMs: 20, spike: 2,
    estimate: { ...TEMPLATES[0].estimate, dau: 123_000 },
    requirements: [{ kind: 'success', min: 0.95 }, { kind: 'spof', max: 1 }] as Requirement[],
  };

  it('keeps the drawing, the load, the «تقدير» numbers and the requirements picked, as a copy', () => {
    const t = makeTemplate(board);
    expect(t).toMatchObject({ title: 'متجري', level: 'سهل', pattern: 'read-heavy', custom: true, farMs: 20, spike: 2, traffic: board.traffic });
    expect(t.id.startsWith('my-')).toBe(true);
    expect(t.estimate.dau).toBe(123_000);
    expect(t.requirements).toEqual(board.requirements);
    expect(t.brief.nonFunctional).toHaveLength(2);
    board.nodes[1].x = 999;
    expect(t.nodes[1].x).toBe(100);
    board.nodes[1].x = 100;
  });

  it('never reuses an id', () => {
    const ids = ['x', 'x', 'y'];
    const t = makeTemplate(board, ['my-x'], () => ids.shift()!);
    expect(t.id).toBe('my-y');
  });

  it('is saved in storage and read back; a bad save is ignored', () => {
    const st = memoryStorage();
    expect(readTemplates(st)).toEqual([]);
    const t = makeTemplate(board);
    writeTemplates(st, [t]);
    expect(readTemplates(st)).toEqual([t]);
    st.setItem(TEMPLATES_KEY, '{nope');
    expect(readTemplates(st)).toEqual([]);
    st.setItem(TEMPLATES_KEY, JSON.stringify([{ id: 5 }, { id: 'my-1', title: 'a', nodes: [], edges: [], level: 'x', pattern: '?', estimate: { dau: 'many' } }]));
    const [only] = readTemplates(st);
    expect(readTemplates(st)).toHaveLength(1);
    expect(only).toMatchObject({ id: 'my-1', level: 'متوسط', pattern: 'simple', custom: true });
    expect(only.estimate.dau).toBe(100_000);
    expect(readTemplates(null)).toEqual([]);
  });

  it('its requirements are what the board is judged by; a shipped id uses its own; else the defaults', () => {
    const t = makeTemplate(board);
    expect(templateRequirements(t.id, [t])).toBe(t.requirements);
    expect(templateRequirements('chat', [t])).toBe(TEMPLATES.find((x) => x.id === 'chat')!.requirements);
    expect(templateRequirements(null, [t])).toBe(DEFAULT_REQUIREMENTS);
    expect(templateRequirements('my-gone', [t])).toBe(DEFAULT_REQUIREMENTS);
  });

  it('the save form starts from the board\'s requirements, with their targets', () => {
    const choices = requirementChoices([{ kind: 'latency', max: 120 }]);
    expect(choices.filter((c) => c.on).map((c) => c.req)).toEqual([{ kind: 'latency', max: 120 }]);
    expect(choices.map((c) => c.req.kind)).toContain('background');
  });
});

describe('the gallery (B7)', () => {
  const mine = makeTemplate({
    title: 'مدونتي', level: 'سهل', pattern: 'simple', nodes: [], edges: [], traffic: { static: 0, read: 1, write: 0, upload: 0 }, farMs: 0, spike: 1,
    estimate: TEMPLATES[0].estimate, requirements: DEFAULT_REQUIREMENTS,
  });
  const all = allTemplates([mine]);
  const ids = (f: Parameters<typeof filterTemplates>[1]) => filterTemplates(all, f).map((t) => t.id);

  it('no filter keeps everything, the student\'s last', () => {
    expect(all).toHaveLength(18); // ten use cases, four other solutions, three incidents, one of the student's
    expect(ids({})).toEqual(all.map((t) => t.id));
  });

  it('searches the Arabic title, the English name and the brief', () => {
    expect(ids({ q: 'شات' })).toEqual(['chat']);
    expect(ids({ q: 'ride-hailing' })).toEqual(['ride']);
    expect(ids({ q: 'بوابة الدفع' })).toContain('payments');
    expect(ids({ q: 'مدونتي' })).toEqual([mine.id]);
    expect(ids({ q: 'zzz' })).toEqual([]);
  });

  it('filters by size, level and pattern, and the filters combine', () => {
    expect(ids({ size: 'small' }).sort()).toEqual(['blog', mine.id].sort());
    expect(ids({ level: 'صعب' })).toEqual(['video', 'shop', 'chat', 'payments', 'ride', 'shop-cheap', 'shop-robust', 'incident-retry', 'incident-region']);
    expect(ids({ pattern: 'read-heavy' })).toEqual(['shortener', 'search', 'shortener-cheap', 'shortener-robust', 'incident-stampede']);
    expect(ids({ pattern: 'read-heavy', size: 'large', level: 'متوسط' })).toEqual(['shortener', 'search', 'shortener-cheap', 'shortener-robust']);
    expect(ids({ pattern: 'read-heavy', level: 'صعب' })).toEqual([]);
    expect(ids({ q: 'بحث', pattern: 'async' })).toEqual([]);
  });
});
