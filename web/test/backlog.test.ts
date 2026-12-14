/* C19: Workers sized to the backlog: a Queue that falls behind grows a backlog, a scaling Worker reads it, and it drains. */
import { describe, expect, it } from 'vitest';
import { analyze, describeBacklog, evaluate, profileMoment, profileOf, runTimeline, summarizeTimeline, workersNeeded, type Graph } from '@/core';

/** client → app → queue → worker(s) → storage; 50 uploads/s. A Worker handles `cap`/s. */
const G = (worker: object, upload = 50): Graph => ({
  nodes: [
    { id: 'c', type: 'client' }, { id: 'a', type: 'app', capacity: 100000 }, { id: 'q', type: 'queue', capacity: 100000 },
    { id: 'w', type: 'worker', capacity: 20, ...worker }, { id: 's', type: 'storage', capacity: 100000 },
  ],
  edges: [{ from: 'c', to: 'a' }, { from: 'a', to: 'q' }, { from: 'q', to: 'w' }, { from: 'w', to: 's' }],
  traffic: { static: 0, read: 0, write: 0, upload },
});
const spike = (g: Graph) => {
  const p = profileOf('spike');
  return summarizeTimeline(runTimeline(g, profileMoment('spike', 5), p.duration, p.steps));
};

describe('C19 backlog', () => {
  it('a queue says what comes in and what its workers can take', () => {
    const a = analyze(G({ instances: 2 }));
    expect(a.queues.q.in).toBeCloseTo(50, 6);
    expect(a.queues.q.drain).toBe(40);
    expect(a.queues.q.workers).toEqual(['w']);
    expect(analyze(G({ instances: 4 })).queues.q.drain).toBe(80);
  });
  it('a dead worker drains nothing, a dead queue is gone', () => {
    expect(analyze(G({}), { dead: new Set(['w']) }).queues.q.drain).toBe(0);
    expect(analyze(G({}), { dead: new Set(['q']) }).queues.q).toBeUndefined();
  });
  it('workers that cannot keep up are warned about, with the growth per second', () => {
    const w = evaluate(G({ instances: 2 }), { goals: [], stars: [], spike: 1 }).warnings.map((x) => x.text).join('|');
    expect(w).toMatch(/backlog بيكبر 10 رسالة/);
    const ok = evaluate(G({ instances: 4 }), { goals: [], stars: [], spike: 1 }).warnings.map((x) => x.text).join('|');
    expect(ok).not.toMatch(/backlog/);
    const peakOnly = evaluate(G({ instances: 4 }), { goals: [], stars: [], spike: 3 }).warnings.map((x) => x.text).join('|');
    expect(peakOnly).toMatch(/وقت الذروة الـ backlog/);
  });
  it('workersNeeded: the rate plus working the backlog off in time', () => {
    expect(workersNeeded(50, 20, 0, 60, 1)).toBe(3);
    expect(workersNeeded(50, 20, 0, 60, 0.8)).toBe(4);
    expect(workersNeeded(50, 20, 3000, 60, 1)).toBe(5);
    expect(workersNeeded(0, 20)).toBe(1);
    expect(workersNeeded(5, 0)).toBe(0);
  });
  it('a spike makes a backlog that drains after it', () => {
    const s = spike(G({ instances: 7 }));
    expect(s.maxBacklog).toBeGreaterThan(1000);
    expect(s.drainSec).not.toBeNull();
    expect(describeBacklog(s)).toMatch(/أكبر backlog .* واتفضى بعد/);
    expect(describeBacklog(spike(G({ instances: 20 })))).toBe('');
  });
  it('workers that scale on the queue depth drain it faster than fixed ones', () => {
    const fixed = spike(G({ instances: 4 }));
    const auto = spike(G({ autoscale: { min: 4, max: 40, target: 0.8, warmup: 10 } }));
    expect(auto.maxBacklog).toBeLessThan(fixed.maxBacklog);
    expect(auto.drainSec).not.toBeNull();
    expect(auto.drainSec!).toBeLessThanOrEqual(fixed.drainSec ?? Infinity);
  });
  it('a queue that never catches up says it is not empty at the end', () => {
    const s = spike(G({ instances: 1 }, 50));
    expect(s.drainSec).toBeNull();
    expect(describeBacklog(s)).toMatch(/ماتفضاش/);
  });
});
