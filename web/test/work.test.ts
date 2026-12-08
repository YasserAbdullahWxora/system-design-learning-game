/*
 * Build as a work simulation (core/work.ts): sprint statuses, requirement checks and stars, Yehia's reactions,
 * his help while you draw (wrong arrows, lonely components, stuck), his fixes, XP and badges.
 */
import { describe, expect, it } from 'vitest';
import {
  G, HELP_AFTER, TASKS, applyFix, edgeIssue, evaluateTask, levelOf, nextReaction, pickHelp, scoreSubmit, statusOf, taskById,
  type HelpMemory, type Task, type WGraph,
} from '@/core/work.ts';

const t104 = taskById('t104') as Task;
const startOf = (t: Task): WGraph => ({
  nodes: (t.start?.nodes || []).map(([id, type, x, y]) => ({ id, type, x, y })),
  edges: (t.start?.edges || []).map(([from, to]) => ({ from, to })),
});
const add = (g: WGraph, id: string, type: string, links: [string, string][] = []): WGraph => ({
  nodes: [...g.nodes, { id, type, x: 0, y: 400 }],
  edges: [...g.edges, ...links.map(([from, to]) => ({ from, to }))],
});
const mem = (over: Partial<HelpMemory> = {}): HelpMemory => ({ seen: {}, helped: {}, born: {}, drawStart: 0, lastChange: 0, ...over });

describe('tickets', () => {
  it('every open ticket has a starting board, requirements and star rules that point at real ids', () => {
    for (const t of TASKS.filter((x) => x.start)) {
      const reqIds = t.reqs.map((r) => r.id), qIds = t.questions.map((q) => q.id);
      t.questions.forEach((q) => q.reveal && expect(reqIds).toContain(q.reveal));
      t.starRules.forEach((s) => ('reqs' in s ? s.reqs : s.asked).forEach((id) => expect('reqs' in s ? reqIds : qIds).toContain(id)));
      // the system as it runs today already meets the visible requirements
      t.reqs.filter((r) => !r.hidden).forEach((r) => expect(r.test(startOf(t)), t.id + ':' + r.id).toBe(true));
    }
  });
  it('graph helpers follow arrows for reach, either direction for link', () => {
    const g = startOf(t104);
    expect(G.reach(g, 'client', 'db')).toBe(true);
    expect(G.reach(g, 'db', 'client')).toBe(false);
    expect(G.link(g, 'db', 'app')).toBe(true);
  });
});

describe('sprint board status', () => {
  it('backlog while the lesson is ahead, to do until touched, in progress once touched, shipped with a star', () => {
    expect(statusOf(taskById('t105') as Task, 0, true)).toBe('backlog');
    expect(statusOf(t104, 0, false)).toBe('todo');
    expect(statusOf(t104, 0, true)).toBe('doing');
    expect(statusOf(t104, 1, true)).toBe('done');
  });
});

describe('review', () => {
  it('the starting board gets no star; the search index earns the first one', () => {
    expect(evaluateTask(t104, startOf(t104), []).stars).toBe(0);
    const g = add(startOf(t104), 'n1', 'search', [['a', 'n1']]);
    expect(evaluateTask(t104, g, []).stars).toBe(1);
  });
  it('stars are earned in order, and asking is the third', () => {
    let g = add(startOf(t104), 'n1', 'search', [['a', 'n1']]);
    g = add(g, 'n2', 'cache', [['a', 'n2']]);
    g = add(g, 'n3', 'queue', [['a', 'n3']]);
    g = add(g, 'n4', 'worker', [['n3', 'n4'], ['n4', 'n1']]);
    expect(evaluateTask(t104, g, []).stars).toBe(2);
    expect(evaluateTask(t104, g, ['fuzzy', 'load', 'fresh']).stars).toBe(3);
  });
  it('a missed hidden requirement tells you which question would have revealed it', () => {
    const r = evaluateTask(t104, startOf(t104), []).res.find((x) => x.id === 'index');
    expect(r?.ok).toBe(false);
    expect(r?.note).toContain('الناس ممكن تغلط في كتابة اسم الأكلة؟');
  });
});

describe('Yehia reacts to the board', () => {
  it('says the first matching line once, then questions an off-topic component', () => {
    const g = add(startOf(t104), 'n1', 'search');
    expect(nextReaction(t104, g, [], 'search')?.id).toBe('r-search');
    expect(nextReaction(t104, g, ['r-search'], 'search')).toBeNull();
    const s = add(startOf(t104), 'n2', 'storage');
    expect(nextReaction(t104, s, [], 'storage')?.id).toBe('gen-storage');
  });
});

describe('Yehia helps while you draw', () => {
  it('flags a reversed arrow after a while and turns it around', () => {
    const g: WGraph = { ...startOf(t104), edges: [...startOf(t104).edges, { from: 'd', to: 'a' }] };
    expect(edgeIssue(g, { from: 'd', to: 'a' })?.kind).toBe('reverse');
    const first = pickHelp(t104, g, [], mem(), 1000, false);
    expect(first.help).toBeNull(); // just seen
    const later = pickHelp(t104, g, [], first.mem, 1000 + HELP_AFTER.wrongEdge + 1, false);
    expect(later.help?.label).toBe('اعكسه');
    const fixed = applyFix(g, later.help!.fix!);
    expect(fixed.edges.filter((e) => e.from === 'd' && e.to === 'a')).toHaveLength(0);
    expect(fixed.edges.filter((e) => (e.from === 'a' && e.to === 'd') || (e.from === 'd' && e.to === 'a'))).toHaveLength(1);
  });
  it('reroutes a request that skips the app', () => {
    const g = add(startOf(t104), 'n1', 'cache', [['c', 'n1']]);
    const iss = edgeIssue(g, { from: 'c', to: 'n1' });
    expect(iss?.kind).toBe('client');
    const fixed = applyFix(g, { kind: 'edge', from: 'c', to: 'n1' });
    expect(fixed.edges).toContainEqual({ from: 'a', to: 'n1' });
    expect(fixed.edges.some((e) => e.from === 'c' && e.to === 'n1')).toBe(false);
  });
  it('wires a lonely component to what it belongs to', () => {
    const g = add(startOf(t104), 'n1', 'search');
    const h = pickHelp(t104, g, [], mem({ born: { n1: 0 } }), HELP_AFTER.orphan + 1, false).help;
    expect(h?.label).toBe('وصّلهولي');
    const fixed = applyFix(g, h!.fix!);
    expect(G.link(fixed, 'app', 'search')).toBe(true);
  });
  it('when you are stuck, shows a missing known requirement, else suggests the question that reveals one', () => {
    const g = startOf(t104);
    const known = pickHelp(t104, g, ['index'], mem(), HELP_AFTER.stuck + 1, false).help;
    expect(known?.fix).toEqual({ kind: 'req', id: 'index' });
    const fixed = applyFix(g, known!.fix!);
    expect(evaluateTask(t104, fixed, []).res.find((r) => r.id === 'index')?.ok).toBe(true);
    const hint = pickHelp(t104, g, [], mem(), HELP_AFTER.stuck + 1, false).help;
    expect(hint?.ask).toBe('fuzzy');
  });
  it('never raises the same thing twice, and a forced call always answers', () => {
    const g = add(startOf(t104), 'n1', 'search');
    const one = pickHelp(t104, g, [], mem({ born: { n1: 0 } }), HELP_AFTER.orphan + 1, false);
    const two = pickHelp(t104, g, [], one.mem, HELP_AFTER.orphan + 2, false);
    expect(two.help).toBeNull();
    expect(pickHelp(t104, startOf(t104), [], mem(), 5, true).help).not.toBeNull();
  });
  it('the scale fix always adds a second worker', () => {
    const t106 = taskById('t106') as Task;
    const fixed = applyFix(startOf(t106), { kind: 'req', id: 'scale' });
    expect(G.has(fixed, 'worker', 2)).toBe(true);
    expect(fixed.nodes.map((n) => n.id)).toEqual([...new Set(fixed.nodes.map((n) => n.id))]);
  });
});

describe('XP and badges', () => {
  it('40 XP per new star, plus questions and a solo bonus on the first ship', () => {
    const s = scoreSubmit(t104, { stars: 3, before: 0, asked: ['fuzzy', 'load', 'fresh'], helps: 0, submits: 1, secs: 100, usedNew: true });
    expect(s.gain).toBe(3 * 40 + 30 + 30);
    expect(s.earned).toEqual(['ask', 'solo', 'newc', 'perfect', 'fast']);
    const again = scoreSubmit(t104, { stars: 3, before: 2, asked: [], helps: 2, submits: 3, secs: 900, usedNew: true });
    expect(again.gain).toBe(40);
    expect(again.firstShip).toBe(false);
    expect(scoreSubmit(t104, { stars: 0, before: 0, asked: [], helps: 0, submits: 1, secs: 1, usedNew: false }).earned).toEqual([]);
  });
  it('500 XP per level', () => {
    expect(levelOf(340)).toEqual({ n: 1, in: 340, name: 'متدرب' });
    expect(levelOf(520).name).toBe('Junior');
  });
});
