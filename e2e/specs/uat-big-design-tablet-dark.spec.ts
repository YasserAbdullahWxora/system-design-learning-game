import { test, expect } from '../support/fixtures';
import { target } from '../support/targets';
import { interviewDesign } from '../support/designs';
import type { Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

/* T-090: the 16-node chat board on desktop and tablets, light and dark, with touch. The hard gates are asserted; the rest
   (board left free, touch targets, contrast, where the card bar sits) is printed as `UX90 {json}` for the UX audit
   (docs/ux-audits/2026-12-16-big-design-tablet-dark.md). UX_AUDIT_SHOTS=1 also saves the screenshots next to the report.
   React has no theme toggle, so dark mode is the legacy `.dark` class on <html> (the same tokens the React port reads). */
test.skip(target.name !== 'react', 'React app only');

const SIZES = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'ipad-pro-landscape', width: 1180, height: 820 },
  { name: 'ipad-landscape', width: 1024, height: 768 },
  { name: 'ipad-portrait', width: 768, height: 1024 },
  { name: 'small-tablet', width: 600, height: 960 },
];
const THEMES = ['light', 'dark'] as const;
const SHOTS = process.env.UX_AUDIT_SHOTS ? path.resolve('docs/ux-audits/2026-12-16-big-design-tablet-dark') : '';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

async function shot(page: Page, name: string) {
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.jpg'), type: 'jpeg', quality: 70 });
}

/** Everything the audit reads off one screen state. Pure measurement, no assertion. */
function measure(page: Page) {
  return page.evaluate(() => {
    const W = innerWidth, H = innerHeight;
    const r = (el: Element | null) => { if (!el) return null; const b = el.getBoundingClientRect(); return b.width && b.height ? { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) } : null; };
    const off = (q: string) => { const b = r(document.querySelector(q)); return b ? Math.max(0, -b.x, b.x + b.w - W, -b.y, b.y + b.h - H) : null; };
    const board = document.querySelector('[data-testid="pg-board"]')!;
    // board left free: grid points that land on the board itself (a node, a wire or the empty canvas), not on a panel
    let free = 0, all = 0;
    for (let y = 5; y < H; y += 20) for (let x = 5; x < W; x += 20) {
      all++;
      const el = document.elementFromPoint(x, y);
      if (el && board.contains(el) && !el.closest('.fl, .tbox, .zbox, .nbar, [data-testid="minimap"]')) free++;
    }
    // nodes a finger can reach: the centre of the card hits the card, not a panel over it
    const nodes = [...document.querySelectorAll('[data-testid="board-node"]')];
    const reachable = nodes.filter((n) => { const b = n.getBoundingClientRect(); const c = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return b.x >= 0 && b.y >= 0 && b.right <= W && b.bottom <= H && !!c && n.contains(c); }).length;
    // the card label size a reader actually sees (font size times the board zoom)
    const lab = nodes[0]?.querySelector('.nl') as HTMLElement | null;
    const zoom = nodes[0] ? nodes[0].getBoundingClientRect().width / Math.max(1, (nodes[0] as HTMLElement).offsetWidth) : 0;
    const labelPx = lab ? +(parseFloat(getComputedStyle(lab).fontSize) * zoom).toFixed(1) : 0;
    // touch targets under 44×44 among the visible controls of the Playground chrome (not cards)
    const ctrls = [...document.querySelectorAll('.pg-shell button, .pg-shell select, .pg-shell input, .pg-shell [role="button"]')].filter((b) => {
      const s = getComputedStyle(b); const k = b.getBoundingClientRect();
      return k.width > 0 && k.height > 0 && s.visibility !== 'hidden' && k.right > 0 && k.bottom > 0 && k.x < W && k.y < H && !b.closest('[data-testid="board-node"]') && !b.matches('[data-testid="edge-label"]');
    });
    const small = ctrls.filter((b) => { const k = b.getBoundingClientRect(); return k.width < 44 || k.height < 44; });
    const smallBy: Record<string, number> = {};
    const smallNames = small.map((b) => (b.getAttribute('data-testid') || b.getAttribute('aria-label') || b.textContent || '').trim().slice(0, 16) + ` ${Math.round(b.getBoundingClientRect().width)}x${Math.round(b.getBoundingClientRect().height)}`);
    for (const b of small) { const home = b.closest('.pg-filebar, .pg-view, .pg-dock, .tbox, .zbox, .pg-rail, .pg-lib, .pg-run, .nbar, [data-testid="minimap"]'); const k = home ? (home.className.toString().split(' ')[0] || home.getAttribute('data-testid') || '?') : 'other'; smallBy[k] = (smallBy[k] || 0) + 1; }
    // contrast of real text on its real background
    const rgb = (c: string) => (c.match(/[\d.]+/g) || []).map(Number);
    const lum = ([R, G, B]: number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(R) + 0.7152 * f(G) + 0.0722 * f(B); };
    const bgOf = (el: Element | null): number[] => { while (el) { const c = rgb(getComputedStyle(el).backgroundColor); if (c.length >= 3 && (c[3] ?? 1) > 0.5) return c; el = el.parentElement; } return [255, 255, 255]; };
    const ratio = (el: Element | null) => { if (!el) return null; const a = lum(rgb(getComputedStyle(el).color)), b = lum(bgOf(el)); return +((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(2); };
    const texts = [...document.querySelectorAll('.pg-shell *')].filter((e) => e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim().length > 1) && (e as HTMLElement).offsetParent && e.getBoundingClientRect().width > 0);
    const low = texts.map((e) => ({ e, c: ratio(e)! })).filter((t) => t.c < 4.5);
    const lowSample = low.slice(0, 8).map((t) => `${(t.e.className.toString().split(' ')[0] || t.e.tagName.toLowerCase())}:"${t.e.textContent!.trim().slice(0, 18)}"=${t.c}`);
    // card borders against the board in dark mode: a black border on a near-black board disappears
    const nb = nodes[0] ? (() => { const s = getComputedStyle(nodes[0]); const a = lum(rgb(s.borderTopColor)), b = lum(bgOf(board)); return +((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(2); })() : null;
    return {
      W, H, dark: document.documentElement.classList.contains('dark'),
      hScroll: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      offscreen: { filebar: off('.pg-filebar'), view: off('.pg-view'), dock: off('.pg-dock'), run: off('[data-testid="pg-live"]'), sim: off('[data-testid="pg-sim"]'), legend: off('[data-testid="pg-legend"]') },
      panels: { lib: r(document.querySelector('.pg-lib')), sim: r(document.querySelector('[data-testid="pg-sim"]')), rail: r(document.querySelector('.pg-rail')), dock: r(document.querySelector('.pg-dock')), nbar: r(document.querySelector('[data-testid="node-bar"]')) },
      boardFreePct: Math.round((free / all) * 100), nodesReachable: reachable, nodes: nodes.length, zoom: +zoom.toFixed(2), labelPx,
      controls: ctrls.length, under44: small.length, under44By: smallBy, smallNames,
      textsChecked: texts.length, lowContrast: low.length, lowSample, nodeBorderVsBoard: nb,
      shellClass: document.querySelector('.pg-shell')!.className,
    };
  });
}

/** Run is reachable by a finger: the centre of the button hits the button. */
async function runHittable(page: Page) {
  return page.evaluate(() => {
    const b = document.querySelector('[data-testid="pg-live"]')!.getBoundingClientRect();
    const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
    return !!hit && !!hit.closest('[data-testid="pg-live"]');
  });
}

for (const s of SIZES) for (const theme of THEMES) {
  test.describe(`16-node chat board, ${s.name} ${s.width}×${s.height}, ${theme}`, () => {
    test.use({ viewport: { width: s.width, height: s.height }, hasTouch: true });

    test('the bars, the dock and Run stay on screen and reachable at rest and while traffic runs', async ({ pg, page }) => {
      if (theme === 'dark') await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => document.documentElement.classList.add('dark')));
      await pg.loadDesign(interviewDesign());
      await expect(page.locator('html')).toHaveClass(theme === 'dark' ? /dark/ : /^(?!.*dark)/);
      const hide = page.getByTestId('pg-library-hide');
      if (await hide.isVisible()) await hide.tap();
      await page.waitForTimeout(400); // fit-to-view glide

      const tag = `${s.name}-${theme}`;
      await shot(page, `${tag}-1-rest`);
      const rest = await measure(page);
      console.log('UX90 ' + JSON.stringify({ size: s.name, theme, state: 'rest', ...rest }));

      await pg.live.tap();
      await expect(pg.metrics).toBeVisible();
      await page.waitForTimeout(1500);
      await shot(page, `${tag}-2-running`);
      const run = await measure(page);
      console.log('UX90 ' + JSON.stringify({ size: s.name, theme, state: 'running', ...run }));
      const runOk = await runHittable(page);
      await pg.stopSim();

      // the card bar (rename, settings) under a selected card, and where an on-screen keyboard would cover it
      const target = pg.node('db');
      await target.tap({ force: true });
      const bar = page.getByTestId('node-bar');
      const hasBar = await bar.isVisible().catch(() => false);
      let card: Record<string, unknown> = { hasBar };
      if (hasBar) {
        await page.getByTestId('node-rename').tap().catch(() => {});
        await page.waitForTimeout(200);
        await shot(page, `${tag}-3-card-bar`);
        card = await page.evaluate(() => {
          const H = innerHeight, kb = Math.round(H * (innerWidth > innerHeight ? 0.45 : 0.33)); // iPad keyboard: ~45% landscape, ~33% portrait
          const b = document.querySelector('[data-testid="node-bar"]')!.getBoundingClientRect();
          const f = document.activeElement as HTMLElement | null;
          const fr = f && f !== document.body ? f.getBoundingClientRect() : null;
          return { hasBar: true, bar: { y: Math.round(b.y), h: Math.round(b.height), bottom: Math.round(b.bottom) }, keyboardTop: H - kb, focused: f?.tagName, focusedBottom: fr ? Math.round(fr.bottom) : null, coveredByKeyboard: fr ? fr.bottom > H - kb : b.bottom > H - kb };
        });
      }
      console.log('UX90 ' + JSON.stringify({ size: s.name, theme, state: 'card-bar', ...card }));

      // gates: what a player needs to build and run at all
      for (const m of [rest, run]) {
        expect(m.nodes).toBe(16);
        expect(m.hScroll, 'page scrolls sideways').toBe(false);
        expect(m.offscreen.filebar, 'file bar off screen (px)').toBe(0);
        expect(m.offscreen.view, 'view bar off screen (px)').toBe(0);
        expect(m.offscreen.dock, 'dock off screen (px)').toBe(0);
        expect(m.offscreen.run, 'Run off screen (px)').toBe(0);
      }
      expect(run.offscreen.sim, 'results panel off screen (px)').toBe(0);
      expect(runOk, 'Stop/Run is not covered while traffic runs').toBe(true);
    });
  });
}
