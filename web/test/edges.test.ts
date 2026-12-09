/* One arrow's connection on the board (core/edges.ts): rule, choice, override, reset, what gets saved. */
import { describe, expect, it } from 'vitest';
import { choicesFor, chooseEdge, edgeInfo, edgeToSave, resetEdge } from '@/core/edges.ts';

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
  it('an auto pair offers what the rule says first, then the rest', () => {
    expect(choicesFor(edgeInfo(e, 'app', 'db')).map((c) => c.protocol)).toEqual(['SQL', 'HTTP API', 'gRPC', 'Event', 'Webhook']);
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
