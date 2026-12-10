/*
 * The design as a plain SVG picture (Real tool, R5). No library, no PNG: we draw it ourselves, so it is a pure
 * function of the design and can be tested on its own.
 *
 *   toSVG(design, comp)  →  "<svg …>…</svg>"
 *
 * It draws the frames (with what they own), the arrows with their word (none on the obvious ones, like the board),
 * the components as cards (a «رسم بس» one faded and dashed), and the notes.
 */
import { ALL_COMP } from './data.ts';
import { edgeInfo } from './edges.ts';
import { NODE_SIZE, ownership } from './frames.ts';
import type { Design } from './schema.ts';
import type { ColorCat, ComponentCatalog } from './types.ts';

const PAD = 40;
const FONT = "system-ui, -apple-system, 'Segoe UI', Tahoma, sans-serif";
const MONO = "ui-monospace, 'SF Mono', Menlo, monospace";
const INK = '#0d0d0d';
const PAPER = '#fbf7ec';
const MUTED = '#6b6457';
const TILE: Record<ColorCat, string> = { edge: '#ffd84d', compute: '#bcadff', data: '#8fe3d6', async: '#c6ec6b' };
const CAT_EN: Record<ColorCat, string> = { edge: 'Network', compute: 'Compute', data: 'Data', async: 'Async' };

/** Text for an SVG document: & < > " ' escaped. */
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const r1 = (n: number) => Math.round(n * 10) / 10;
const hasArabic = (s: string) => /[؀-ۿ]/.test(s);
/** A rough text width, enough to size label backgrounds and notes. */
const textW = (s: string, px: number) => s.length * px * 0.6;

interface Rect { x: number; y: number; w: number; h: number }
/** Where the line from the center of `a` toward `to` leaves the box `a`. */
function exitPoint(a: Rect, to: { x: number; y: number }) {
  const cx = a.x + a.w / 2;
  const cy = a.y + a.h / 2;
  const dx = to.x - cx;
  const dy = to.y - cy;
  if (!dx && !dy) return { x: cx, y: cy };
  const s = Math.min(dx ? a.w / 2 / Math.abs(dx) : Infinity, dy ? a.h / 2 / Math.abs(dy) : Infinity);
  return { x: cx + dx * s, y: cy + dy * s };
}
function noteBox(n: { x: number; y: number; text: string }): Rect {
  const lines = (n.text || ' ').split('\n');
  const w = Math.min(220, Math.max(90, ...lines.map((l) => textW(l, 12) + 18)));
  return { x: n.x, y: n.y, w, h: lines.length * 17 + 12 };
}

/** The design as an SVG document. `comp` must know every component in it (pass the registry's catalog). */
export function toSVG(d: Design, comp: ComponentCatalog = ALL_COMP): string {
  const S = NODE_SIZE;
  const types = new Map(d.nodes.map((n) => [n.id, n.type]));
  const boxOf = new Map(d.nodes.map((n) => [n.id, { x: n.x, y: n.y, w: n.w || S.w, h: n.h || S.h }]));
  const notes = d.notes.map((n) => ({ ...n, box: noteBox(n) }));

  // the picture covers everything, frame titles included (they sit above the frame)
  const all: Rect[] = [...boxOf.values(), ...notes.map((n) => n.box), ...d.frames.map((f) => ({ x: f.x, y: f.y - 26, w: f.w, h: f.h + 26 }))];
  if (!all.length) all.push({ x: 0, y: 0, w: S.w, h: S.h });
  const minX = Math.min(...all.map((b) => b.x)) - PAD;
  const minY = Math.min(...all.map((b) => b.y)) - PAD;
  const W = Math.max(...all.map((b) => b.x + b.w)) + PAD - minX;
  const H = Math.max(...all.map((b) => b.y + b.h)) + PAD - minY;

  const out: string[] = [];
  out.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${r1(W)}" height="${r1(H)}" viewBox="${r1(minX)} ${r1(minY)} ${r1(W)} ${r1(H)}" direction="ltr" font-family="${esc(FONT)}">`,
  );
  out.push(`<title>${esc(d.name || 'System design')}</title>`);
  out.push(`<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${INK}"/></marker></defs>`);
  out.push(`<rect x="${r1(minX)}" y="${r1(minY)}" width="${r1(W)}" height="${r1(H)}" fill="${PAPER}"/>`);

  // frames, under everything
  const label = (id: string) => {
    const n = d.nodes.find((x) => x.id === id);
    return (n && (n.label || comp[n.type]?.label)) || id;
  };
  const owns = ownership(d.frames, d.nodes, S);
  for (const f of d.frames) {
    out.push(`<g class="sd-frame">`);
    out.push(`<rect x="${r1(f.x)}" y="${r1(f.y)}" width="${r1(f.w)}" height="${r1(f.h)}" fill="#4f46e5" fill-opacity="0.04" stroke="${INK}" stroke-opacity="0.7" stroke-width="2" stroke-dasharray="8 6"/>`);
    if (f.text) {
      const tw = textW(f.text, 13) + 16;
      out.push(`<rect x="${r1(f.x - 1)}" y="${r1(f.y - 25)}" width="${r1(tw)}" height="22" fill="#fff" stroke="${INK}" stroke-width="2"/>`);
      out.push(`<text x="${r1(f.x + 7)}" y="${r1(f.y - 9)}" font-size="13" font-weight="800" fill="${INK}"${hasArabic(f.text) ? ' direction="rtl" unicode-bidi="plaintext"' : ''}>${esc(f.text)}</text>`);
    }
    const inside = owns[f.id] || [];
    if (inside.length) {
      const count = new Map<string, number>();
      inside.forEach((id) => count.set(label(id), (count.get(label(id)) || 0) + 1));
      const line = [...count].map(([n, k]) => (k > 1 ? `${n} ×${k}` : n)).join(' · ');
      out.push(`<text class="sd-owns" x="${r1(f.x + 8)}" y="${r1(f.y + f.h - 8)}" font-size="11" fill="${MUTED}"><tspan font-family="${esc(MONO)}" font-weight="800">owns</tspan> ${esc(line)}</text>`);
    }
    out.push(`</g>`);
  }

  // arrows, then their words (so a word is never under another arrow)
  const words: string[] = [];
  for (const e of d.edges) {
    const a = boxOf.get(e.from);
    const b = boxOf.get(e.to);
    if (!a || !b) continue;
    const p = exitPoint(a, { x: b.x + b.w / 2, y: b.y + b.h / 2 });
    const q = exitPoint(b, { x: a.x + a.w / 2, y: a.y + a.h / 2 });
    const dash = e.kind === 'async' ? ' stroke-dasharray="7 5"' : e.kind === 'replication' ? ' stroke-dasharray="2 4"' : '';
    out.push(`<line class="sd-edge" x1="${r1(p.x)}" y1="${r1(p.y)}" x2="${r1(q.x)}" y2="${r1(q.y)}" stroke="${INK}" stroke-width="2"${dash} marker-end="url(#ah)"/>`);
    const info = edgeInfo(e, types.get(e.from) || '', types.get(e.to) || '', comp);
    if (!info.label) continue;
    const mx = (p.x + q.x) / 2;
    const my = (p.y + q.y) / 2;
    const tw = textW(info.label, 11) + 10;
    const solid = !info.auto;
    words.push(
      `<g class="sd-elab"><rect x="${r1(mx - tw / 2)}" y="${r1(my - 19)}" width="${r1(tw)}" height="17" rx="4" fill="${solid ? '#fff' : PAPER}" fill-opacity="${solid ? 1 : 0.9}"${solid ? ` stroke="${INK}" stroke-width="1.5"` : ''}/>` +
        `<text x="${r1(mx)}" y="${r1(my - 6.5)}" text-anchor="middle" font-family="${esc(MONO)}" font-size="11" font-weight="${solid ? 800 : 700}" fill="${INK}"${solid ? '' : ' fill-opacity="0.8"'}>${esc(info.label)}</text></g>`,
    );
  }
  out.push(...words);

  // the components
  for (const n of d.nodes) {
    const c = comp[n.type];
    const name = n.label || c?.label || n.type;
    const cat: ColorCat = c?.cat || 'compute';
    const sub = n.visualOnly ? 'رسم بس' : c?.en && c.en !== name ? c.en : CAT_EN[cat];
    const vo = !!n.visualOnly;
    const W = n.w || S.w, H = n.h || S.h, my = n.y + H / 2;
    out.push(`<g class="sd-node${vo ? ' visual' : ''}" data-id="${esc(n.id)}"${vo ? ' opacity="0.55"' : ''}>`);
    if (!vo) out.push(`<rect x="${r1(n.x)}" y="${r1(n.y + 4)}" width="${r1(W)}" height="${r1(H)}" rx="10" fill="${INK}"/>`);
    out.push(`<rect x="${r1(n.x)}" y="${r1(n.y)}" width="${r1(W)}" height="${r1(H)}" rx="10" fill="#fff" stroke="${INK}" stroke-width="2"${vo ? ' stroke-dasharray="6 4"' : ''}/>`);
    out.push(`<rect x="${r1(n.x + W - 46)}" y="${r1(my - 19)}" width="36" height="38" rx="8" fill="${vo ? '#e8e2d3' : TILE[cat]}" stroke="${INK}" stroke-width="2"/>`);
    out.push(`<text x="${r1(n.x + 12)}" y="${r1(my - 3)}" font-size="13" font-weight="900" fill="${INK}"${hasArabic(name) ? ' unicode-bidi="plaintext"' : ''}>${esc(name)}</text>`);
    out.push(`<text x="${r1(n.x + 12)}" y="${r1(my + 14)}" font-size="10" font-weight="700" fill="${MUTED}"${vo ? '' : ` font-family="${esc(MONO)}"`}>${esc(sub)}</text>`);
    out.push(`</g>`);
  }

  // the notes
  for (const n of notes) {
    const b = n.box;
    out.push(`<g class="sd-note"><rect x="${r1(b.x)}" y="${r1(b.y)}" width="${r1(b.w)}" height="${r1(b.h)}" fill="#ffd84d" stroke="${INK}" stroke-width="2"/>`);
    const rtl = hasArabic(n.text);
    n.text.split('\n').forEach((l, i) => {
      out.push(
        `<text x="${r1(rtl ? b.x + b.w - 9 : b.x + 9)}" y="${r1(b.y + 20 + i * 17)}" font-size="12" font-weight="800" fill="${INK}"${rtl ? ' direction="rtl" text-anchor="start"' : ''}>${esc(l)}</text>`,
      );
    });
    out.push(`</g>`);
  }
  out.push(`</svg>`);
  return out.join('\n');
}
