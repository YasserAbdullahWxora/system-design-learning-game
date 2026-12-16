import { readFile } from 'node:fs/promises';
import type { Download, Page } from '@playwright/test';
import { test, expect } from '../support/fixtures';
import { target } from '../support/targets';
import { PlaygroundPage } from '../pages/playground';

// T-089 (UAT: SVG, PDF, Mermaid and Share link were never tried): every export really writes a file,
// the file is not empty and starts with its format's signature, on a big board with an Arabic name.
test.skip(target.name !== 'react', 'React app only');

const BOARD = 'متجر العروض';
const SLUG = 'متجر-العروض';

async function renameBoard(page: Page, name: string) {
  await page.getByTestId('pg-boards').click();
  await page.getByTestId('pg-board-rename').first().click();
  await page.getByTestId('pg-board-rename-input').fill(name);
  await page.getByTestId('pg-board-rename-input').press('Enter');
  await expect(page.getByTestId('pg-board-name')).toHaveText(name);
}

async function download(page: Page, testId: string): Promise<{ dl: Download; bytes: Buffer }> {
  await page.getByTestId('pg-export-image').click();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId(testId).click()]);
  expect(await dl.failure()).toBeNull();
  const bytes = await readFile((await dl.path())!);
  return { dl, bytes };
}

const FORMATS = [
  { id: 'png', testId: 'pg-export-png', ext: 'png', sig: (b: Buffer) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { id: 'svg', testId: 'pg-export-svg', ext: 'svg', sig: (b: Buffer) => /^\s*(<\?xml[^>]*>\s*)?<svg[\s>]/.test(b.toString('utf8', 0, 400)) && b.toString('utf8').trimEnd().endsWith('</svg>') },
  { id: 'pdf', testId: 'pg-export-pdf', ext: 'pdf', sig: (b: Buffer) => b.toString('latin1', 0, 5) === '%PDF-' && b.toString('latin1', b.length - 1024).includes('%%EOF') },
  { id: 'mermaid', testId: 'pg-export-mermaid', ext: 'mmd', sig: (b: Buffer) => /^\s*(flowchart|graph)\b/.test(b.toString('utf8')) },
] as const;

test.describe('export: every format writes a real file (T-089)', () => {
  for (const f of FORMATS) {
    test(`${f.id}: big board, Arabic name → a non-empty .${f.ext} with the right signature`, async ({ pg, page, context }) => {
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);
      await pg.loadUseCase('shop');
      await expect(pg.nodes).toHaveCount(14);
      await renameBoard(page, BOARD);

      const { dl, bytes } = await download(page, f.testId);
      expect(dl.suggestedFilename()).toBe(`${SLUG}.${f.ext}`);
      expect(bytes.length, 'file size').toBeGreaterThan(f.id === 'mermaid' ? 50 : 1000);
      expect(f.sig(bytes), `${f.id} signature`).toBe(true);
      if (f.id === 'mermaid') {
        // every card of the board is in the text (14 nodes → at least 13 edges lines plus the declarations)
        expect(bytes.toString('utf8').split('\n').filter((l) => l.trim()).length).toBeGreaterThan(14);
      }
    });
  }

  test('share link: the copied link opens the same board read-only in a fresh browser', async ({ pg, page, browser, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await pg.loadUseCase('shop');
    await renameBoard(page, BOARD);
    const nodes = await pg.nodes.count();

    await page.getByTestId('pg-export-image').click();
    await page.getByTestId('pg-share-link').click();
    await expect(pg.toasts.last()).toContainText('اللينك اتنسخ');
    const link = await page.evaluate(() => navigator.clipboard.readText());
    expect(link).toContain('#/playground/s1.');

    const other = await browser.newContext({ locale: 'ar-EG', viewport: { width: 1440, height: 900 } });
    try {
      const p = await other.newPage();
      await p.goto(link);
      await expect(p.getByTestId('pg-shared')).toBeVisible();
      await expect(p.getByTestId('pg-shared-name')).toHaveText(BOARD);
      const shown = new PlaygroundPage(p);
      await expect(shown.nodes).toHaveCount(nodes);
      // read-only: no file bar, no library, Delete does nothing
      await expect(p.getByTestId('pg-filebar')).toHaveCount(0);
      await expect(p.getByTestId('pg-library')).toHaveCount(0);
      await shown.nodes.nth(1).click({ force: true });
      await p.keyboard.press('Delete');
      await expect(shown.nodes).toHaveCount(nodes);
    } finally {
      await other.close();
    }
  });
});
