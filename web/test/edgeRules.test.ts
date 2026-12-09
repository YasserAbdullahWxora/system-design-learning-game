/* Which connection an arrow gets (core/edgeRules.ts): auto for known pairs, a decision for service ↔ service / 3rd party. */
import { describe, expect, it } from 'vitest';
import { builtinCatalog, customDef } from '@/core';
import { DECISION_DEFAULT, behaviorOf, ruleFor, ruleForBehaviors } from '@/core/edgeRules.ts';

describe('behaviorOf', () => {
  it('maps every built-in component to a behavior', () => {
    expect(behaviorOf('client')).toBe('client');
    expect(behaviorOf('cdn')).toBe('edge');
    expect(behaviorOf('lb')).toBe('edge');
    expect(behaviorOf('app')).toBe('service');
    expect(behaviorOf('db')).toBe('store');
    expect(behaviorOf('replica')).toBe('store');
    expect(behaviorOf('cache')).toBe('cache');
    expect(behaviorOf('queue')).toBe('queue');
    expect(behaviorOf('worker')).toBe('worker');
    expect(behaviorOf('storage')).toBe('blob');
  });
  it('a custom component behaves like its base; an unknown type like a service', () => {
    const comp = builtinCatalog();
    comp.xpg = customDef({ id: 'xpg', label: 'Postgres', catId: 'database', base: 'db', cap: 300, cost: 90 }, comp);
    expect(behaviorOf('xpg', comp)).toBe('store');
    expect(behaviorOf('nope', comp)).toBe('service');
  });
});

describe('ruleFor: known pairs are auto', () => {
  const cases: [string, string, string, string][] = [
    ['client', 'cdn', 'sync', 'HTTPS'],
    ['client', 'lb', 'sync', 'HTTPS'],
    ['lb', 'app', 'sync', 'HTTP'],
    ['cdn', 'app', 'sync', 'HTTP'],
    ['app', 'db', 'sync', 'SQL'],
    ['app', 'cache', 'sync', 'Cache'],
    ['app', 'storage', 'sync', 'Object API'],
    ['app', 'queue', 'async', 'Enqueue'],
    ['queue', 'worker', 'async', 'Consume'],
    ['worker', 'db', 'sync', 'SQL'],
    ['worker', 'storage', 'sync', 'Object API'],
    ['db', 'replica', 'replication', 'Replication'],
  ];
  it('only a caller → database / cache is quiet (no word on the arrow)', () => {
    const quiet = cases.filter(([f, t]) => ruleFor(f, t).quiet).map(([f, t]) => f + '>' + t);
    expect(quiet.sort()).toEqual(cases.filter(([, , , p]) => p === 'SQL' || p === 'Cache').map(([f, t]) => f + '>' + t).sort());
  });
  it.each(cases)('%s → %s = %s %s', (from, to, kind, protocol) => {
    expect(ruleFor(from, to)).toMatchObject({ kind, protocol, auto: true });
  });
  it('a custom component gets the rule of its base', () => {
    const comp = builtinCatalog();
    comp.xpg = customDef({ id: 'xpg', label: 'Postgres', catId: 'database', base: 'db', cap: 300, cost: 90 }, comp);
    expect(ruleFor('app', 'xpg', comp)).toEqual({ kind: 'sync', protocol: 'SQL', auto: true, quiet: true });
  });
});

describe('ruleFor: design decisions are not auto', () => {
  it('service ↔ service starts as HTTP API · sync', () => {
    expect(ruleFor('app', 'app')).toEqual(DECISION_DEFAULT);
    expect(ruleFor('app', 'app').auto).toBe(false);
  });
  it('service or worker ↔ 3rd party is a decision', () => {
    expect(ruleForBehaviors('service', 'external')).toEqual(DECISION_DEFAULT);
    expect(ruleForBehaviors('worker', 'external')).toEqual(DECISION_DEFAULT);
    expect(ruleForBehaviors('external', 'service')).toEqual(DECISION_DEFAULT);
  });
  it('returns a fresh object each time (callers may change it)', () => {
    const a = ruleFor('app', 'app');
    a.protocol = 'gRPC';
    expect(ruleFor('app', 'app').protocol).toBe('HTTP API');
  });
});

describe('ruleForBehaviors: the Advanced behaviors (R3)', () => {
  it('topic: publish in, consume out', () => {
    expect(ruleForBehaviors('service', 'topic')).toEqual({ kind: 'async', protocol: 'Publish', auto: true });
    expect(ruleForBehaviors('topic', 'worker')).toEqual({ kind: 'async', protocol: 'Consume', auto: true });
  });
  it('a store feeding a derived store (search index) is async', () => {
    expect(ruleForBehaviors('store', 'store').kind).toBe('replication');
    expect(ruleForBehaviors('store', 'cache')).toEqual({ kind: 'async', protocol: 'Sync', auto: true });
  });
  it('a trigger (cron) schedules work', () => {
    expect(ruleForBehaviors('trigger', 'worker')).toEqual({ kind: 'async', protocol: 'Schedule', auto: true });
  });
});

describe('cache → database', () => {
  it('is read-through, with a note that cache-aside is the usual way', () => {
    const r = ruleFor('cache', 'db');
    expect(r).toMatchObject({ kind: 'sync', protocol: 'Read-through', auto: true });
    expect(r.note).toContain('cache-aside');
    expect(ruleFor('cache', 'replica').protocol).toBe('Read-through');
    expect(ruleFor('app', 'cache').note).toBeUndefined();
  });
});
