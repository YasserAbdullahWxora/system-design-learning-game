/* One arrow's connection on the board (core/edges.ts): rule, choice, override, reset, what gets saved. */
import { describe, expect, it } from 'vitest';
import { choicesFor, chooseEdge, edgeInfo, edgeToSave, edgeWithChoice, resetEdge } from '@/core/edges.ts';
import { optionsFor } from '@/core/edgeRules.ts';

const e = { from: 'a', to: 'b' };

describe('edgeInfo', () => {
  it('a known pair follows the rule: auto, faded label is just the protocol', () => {
    const i = edgeInfo(e, 'app', 'queue');
    expect(i).toMatchObject({ kind: 'async', protocol: 'Enqueue', auto: true, decision: false, overridden: false, label: 'Enqueue' });
  });
  it('an obvious pair (App → Database / Cache) keeps its protocol but shows no word', () => {
    expect(edgeInfo(e, 'app', 'db')).toMatchObject({ kind: 'sync', protocol: 'SQL', auto: true, label: '' });
    expect(edgeInfo(e, 'app', 'replica')).toMatchObject({ protocol: 'SQL', label: '' });
    expect(edgeInfo(e, 'worker', 'cache')).toMatchObject({ protocol: 'Cache', label: '' });
    expect(edgeInfo(e, 'cache', 'db').label).toBe('Read-through'); // unusual: still said
  });
  it('a decision pair starts as HTTP API · sync', () => {
    const i = edgeInfo(e, 'app', 'app');
    expect(i).toMatchObject({ kind: 'sync', protocol: 'HTTP API', auto: false, decision: true, overridden: false, label: 'HTTP API · sync' });
  });
  it('a choice on a decision pair is shown with its kind', () => {
    const i = edgeInfo(chooseEdge(e, { kind: 'async', protocol: 'Event' }), 'app', 'app');
    expect(i).toMatchObject({ kind: 'async', protocol: 'Event', auto: false, decision: true, label: 'Event · async' });
  });
  it('overriding an auto pair («غيّرها برضه») is marked as overridden', () => {
    const i = edgeInfo(chooseEdge(e, { kind: 'sync', protocol: 'gRPC' }), 'app', 'db');
    expect(i).toMatchObject({ protocol: 'gRPC', auto: false, decision: false, overridden: true, label: 'gRPC · sync' });
    expect(i.rule).toMatchObject({ kind: 'sync', protocol: 'SQL', auto: true });
  });
  it('a half-saved or broken choice is ignored', () => {
    expect(edgeInfo({ ...e, auto: false, kind: 'sync' }, 'app', 'db').protocol).toBe('SQL');
    expect(edgeInfo({ ...e, auto: false, kind: 'push' as never, protocol: 'X' }, 'app', 'db').protocol).toBe('SQL');
    expect(edgeInfo({ ...e, auto: true, kind: 'async', protocol: 'X' }, 'app', 'db').protocol).toBe('SQL');
  });
});

describe('choicesFor', () => {
  it('a decision offers the decision protocols, HTTP API first', () => {
    expect(choicesFor(edgeInfo(e, 'app', 'app')).map((c) => c.protocol)).toEqual(['HTTP API', 'gRPC', 'Event', 'Webhook']);
  });
  it('an auto pair offers only what makes sense for it, the rule first', () => {
    expect(choicesFor(edgeInfo(e, 'app', 'db')).map((c) => c.protocol)).toEqual(['SQL']);
    expect(choicesFor(edgeInfo(e, 'db', 'replica')).map((c) => c.protocol)).toEqual(['Replication', 'Sync replication']);
  });
  it('an arrow saved with a choice that no longer fits still shows it', () => {
    const old = chooseEdge(e, { kind: 'async', protocol: 'Event' });
    expect(choicesFor(edgeInfo(old, 'app', 'replica')).map((c) => c.protocol)).toEqual(['SQL', 'Event']);
  });
});

describe('optionsFor: smart choices for a new connection', () => {
  const kinds = (f: string, t: string) => optionsFor(f, t).map((o) => o.kind);
  it('App → Read Replica / Database / Cache: sync only, no async Event', () => {
    for (const t of ['replica', 'db', 'cache']) expect(kinds('app', t).every((k) => k === 'sync')).toBe(true);
    expect(optionsFor('app', 'replica').map((o) => o.protocol)).not.toContain('Event');
  });
  it('Cache → Database offers the write policies; Cache → Read Replica only reads', () => {
    expect(optionsFor('cache', 'db').map((o) => o.protocol)).toEqual(['Read-through', 'Write-through', 'Write-behind']);
    expect(optionsFor('cache', 'replica').map((o) => o.protocol)).toEqual(['Read-through']);
  });
  it('App → Queue / Topic: async only', () => {
    expect(kinds('app', 'queue')).toEqual(['async']);
    expect(kinds('app', 'topic')).toEqual(['async']);
  });
  it('service ↔ service is a real choice; a 3rd party calls back with a webhook first', () => {
    expect(optionsFor('app', 'app').map((o) => o.protocol)).toEqual(['HTTP API', 'gRPC', 'Event', 'Webhook']);
    expect(optionsFor('thirdparty', 'app')[0].protocol).toBe('Webhook');
  });
  it('every option has a hint', () => {
    for (const [f, t] of [['client', 'lb'], ['app', 'db'], ['cache', 'db'], ['queue', 'worker'], ['app', 'thirdparty']])
      expect(optionsFor(f, t).every((o) => o.hint.length > 0)).toBe(true);
  });
});

describe('edgeWithChoice', () => {
  it("picking the rule's own option keeps the arrow auto; anything else is saved as a choice", () => {
    expect(edgeWithChoice(e, { kind: 'sync', protocol: 'SQL' }, 'app', 'db')).toEqual(e);
    expect(edgeWithChoice(e, { kind: 'sync', protocol: 'WebSocket' }, 'client', 'lb')).toMatchObject({ protocol: 'WebSocket', auto: false });
    expect(edgeWithChoice(e, { kind: 'sync', protocol: 'HTTP API' }, 'app', 'app')).toMatchObject({ auto: false });
  });
});

describe('choose, reset, save', () => {
  it('reset drops the choice and goes back to the rule', () => {
    const c = chooseEdge(e, { kind: 'async', protocol: 'Event' });
    expect(resetEdge(c)).toEqual(e);
    expect(edgeInfo(resetEdge(c), 'app', 'app').label).toBe('HTTP API · sync');
  });
  it('choose and reset leave the original arrow alone', () => {
    const orig = { ...e };
    chooseEdge(orig, { kind: 'async', protocol: 'Event' });
    expect(orig).toEqual(e);
  });
  it('saves only a real choice', () => {
    expect(edgeToSave(e)).toEqual(e);
    expect(edgeToSave({ ...e, auto: true, kind: 'sync', protocol: 'SQL' })).toEqual(e);
    expect(edgeToSave(chooseEdge(e, { kind: 'async', protocol: 'Event' }))).toEqual({ ...e, kind: 'async', protocol: 'Event', auto: false });
  });
});
