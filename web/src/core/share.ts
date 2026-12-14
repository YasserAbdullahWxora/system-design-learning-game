/*
 * Share link (D3): a board, its name and its «تقدير» numbers, packed into the URL fragment so it travels without a
 * server. JSON → deflate-raw (CompressionStream, built into browsers and Node) → base64url. Pure and async; no DOM.
 *
 *   #/playground/s1.<payload>
 *
 * A fragment that is too long, not ours, corrupt, or that inflates to something huge (a "zip bomb") gives `null`,
 * never a throw, so the page can say "the link is broken" and carry on.
 */
import type { BoardData } from './boards.ts';

/** The fragment's prefix and format version. */
export const SHARE_PREFIX = 's1.';
/** A longer fragment is refused (browsers and chat apps cut long links anyway). */
export const MAX_SHARE_CHARS = 120_000;
/** The unpacked JSON may not pass this (guards against tiny payloads that inflate to gigabytes). */
export const MAX_SHARE_BYTES = 2_000_000;

export interface SharedBoard {
  name: string;
  data: BoardData;
}

const b64 = (bytes: Uint8Array) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64 = (s: string) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

async function pump(input: Uint8Array, stream: CompressionStream | DecompressionStream, limit = Infinity): Promise<Uint8Array> {
  const writer = stream.writable.getWriter();
  // the write ends with the stream; a corrupt input rejects here and on read, so both are swallowed and read decides
  void writer.write(input as BufferSource).then(() => writer.close()).catch(() => {});
  const reader = stream.readable.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > limit) {
      void reader.cancel().catch(() => {});
      throw new Error('too big');
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

/** The fragment payload for a board: `s1.…` (put it after `#/playground/`). */
export async function encodeShare(shared: SharedBoard): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify({ v: 1, name: shared.name, board: shared.data }));
  return SHARE_PREFIX + b64(await pump(json, new CompressionStream('deflate-raw')));
}

/** The board a fragment payload holds, or null when it is not a good share (wrong prefix, too long, corrupt, wrong shape). */
export async function decodeShare(payload: string | null | undefined): Promise<SharedBoard | null> {
  try {
    if (!payload || !payload.startsWith(SHARE_PREFIX) || payload.length > MAX_SHARE_CHARS) return null;
    const body = payload.slice(SHARE_PREFIX.length);
    if (!/^[A-Za-z0-9_-]+$/.test(body)) return null;
    const json = new TextDecoder('utf-8', { fatal: true }).decode(await pump(unb64(body), new DecompressionStream('deflate-raw'), MAX_SHARE_BYTES));
    const o = JSON.parse(json) as { v?: unknown; name?: unknown; board?: unknown };
    if (!o || o.v !== 1 || !o.board || typeof o.board !== 'object' || Array.isArray(o.board)) return null;
    const data = o.board as BoardData;
    if (!Array.isArray(data.nodes) || !Array.isArray(data.edges)) return null;
    return { name: typeof o.name === 'string' && o.name.trim() ? o.name.trim().slice(0, 80) : 'بورد', data };
  } catch {
    return null;
  }
}

/** The payload inside a route like `#/playground/s1.xxxx` (the route's second part), or null. */
export const shareFromArg = (arg: string | undefined) => (arg && arg.startsWith(SHARE_PREFIX) ? arg : null);

/** The full link for a board, on this page's address. */
export async function shareLink(shared: SharedBoard, base: string): Promise<string> {
  return base.replace(/#.*$/, '') + '#/playground/' + (await encodeShare(shared));
}
