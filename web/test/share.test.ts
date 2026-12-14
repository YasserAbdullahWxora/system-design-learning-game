/*
 * D3: a board in the URL fragment. Round trip, and bad or oversized fragments give null instead of throwing.
 */
import { describe, expect, it } from 'vitest';
import { MAX_SHARE_CHARS, SHARE_PREFIX, decodeShare, encodeShare, shareFromArg, shareLink } from '@/core';

const board = {
  nodes: [{ id: 'client', type: 'client', x: 40, y: 240 }, { id: 'n1', type: 'app', x: 300, y: 240, label: 'الـ API ✓' }],
  edges: [{ from: 'client', to: 'n1' }],
  stickies: [{ id: 's1', x: 0, y: 0, text: 'ملحوظة' }],
  estimate: { dau: 1_000_000, reqPerUser: 20 },
  traffic: { static: 10, read: 20, write: 5, upload: 1 },
};

const deflateRaw = async (text: string) => {
  const s = new CompressionStream('deflate-raw');
  const w = s.writable.getWriter();
  void w.write(new TextEncoder().encode(text)).then(() => w.close());
  const buf = await new Response(s.readable).arrayBuffer();
  return Buffer.from(buf).toString('base64url');
};

describe('share link', () => {
  it('round trips a board with its name and estimate (Arabic included)', async () => {
    const p = await encodeShare({ name: 'شوب v2', data: board });
    expect(p.startsWith(SHARE_PREFIX)).toBe(true);
    expect(p).toMatch(/^[A-Za-z0-9_.-]+$/); // safe in a URL fragment
    expect(await decodeShare(p)).toEqual({ name: 'شوب v2', data: board });
  });
  it('is compressed', async () => {
    const big = { ...board, nodes: Array.from({ length: 60 }, (_, i) => ({ id: 'n' + i, type: 'app', x: i * 10, y: 0 })) };
    const p = await encodeShare({ name: 'x', data: big });
    expect(p.length).toBeLessThan(JSON.stringify(big).length / 2);
  });
  it('builds a link on the page address and finds the payload in the route', async () => {
    const link = await shareLink({ name: 'a', data: board }, 'https://x.test/app/?q=1#/build');
    expect(link.startsWith('https://x.test/app/?q=1#/playground/s1.')).toBe(true);
    expect(shareFromArg(link.split('/playground/')[1])).not.toBeNull();
    expect(shareFromArg('t104')).toBeNull();
    expect(shareFromArg(undefined)).toBeNull();
  });
  it('gives null for anything that is not a good share', async () => {
    for (const bad of [null, undefined, '', 's1.', 's2.abc', 'abc', 's1.%%%', 's1.not-deflate', 's1.' + 'A'.repeat(50)]) {
      expect(await decodeShare(bad as string)).toBeNull();
    }
  });
  it('refuses a payload with the wrong shape', async () => {
    for (const j of ['{}', '[]', '"x"', '{"v":1}', '{"v":2,"board":{"nodes":[],"edges":[]}}', '{"v":1,"board":{"nodes":1,"edges":[]}}', 'nope']) {
      expect(await decodeShare(SHARE_PREFIX + (await deflateRaw(j)))).toBeNull();
    }
  });
  it('a missing name becomes «بورد»', async () => {
    const p = SHARE_PREFIX + (await deflateRaw(JSON.stringify({ v: 1, board: { nodes: [], edges: [] } })));
    expect((await decodeShare(p))?.name).toBe('بورد');
  });
  it('refuses a fragment that is too long, and one that inflates to too much', async () => {
    expect(await decodeShare(SHARE_PREFIX + 'A'.repeat(MAX_SHARE_CHARS))).toBeNull();
    const bomb = SHARE_PREFIX + (await deflateRaw('{"v":1,"pad":"' + 'a'.repeat(5_000_000) + '"}'));
    expect(bomb.length).toBeLessThan(MAX_SHARE_CHARS); // tiny on the wire, huge unpacked
    expect(await decodeShare(bomb)).toBeNull();
  });
});
