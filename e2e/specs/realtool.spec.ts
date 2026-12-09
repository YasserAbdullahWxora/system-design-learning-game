import { readFile } from 'node:fs/promises';
import { expect, test } from '../support/fixtures';
import { target } from '../support/targets';

/* The Playground as a real tool (docs/plan-react-migration.md, R1–R9). New in React only: legacy is frozen. */
test.describe('Real tool: the design as a JSON file (R1)', () => {
  test.skip(target.name !== 'react', 'the real-tool features are React only');

  test('export then import gives back the same board, with the kind of every arrow', async ({ pg, page }) => {
    await pg.open();
    await pg.loadUseCase('shortener');
    const nodes = await pg.nodes.count();
    const edges = await pg.edges.count();

    const [download] = await Promise.all([page.waitForEvent('download'), pg.exportJson.click()]);
    expect(download.suggestedFilename()).toMatch(/^system-design-\d{4}-\d{2}-\d{2}\.json$/);
    const text = await readFile(await download.path(), 'utf8');
    const file = JSON.parse(text);
    expect(file.schema).toBe('sd-design');
    expect(file.nodes).toHaveLength(nodes);
    expect(file.edges).toHaveLength(edges);
    expect(file.edges.every((e: { kind: string; protocol: string }) => e.kind && e.protocol)).toBe(true);

    await pg.clear.click();
    await expect(pg.nodes).toHaveCount(1);
    await pg.importFile.setInputFiles({ name: 'design.json', mimeType: 'application/json', buffer: Buffer.from(text) });
    await expect(pg.nodes).toHaveCount(nodes);
    await expect(pg.edges).toHaveCount(edges);
    await expect(pg.toasts.last()).toContainText('اتفتح الملف');
  });

  test('a broken file is refused with the reason, and the board stays', async ({ pg }) => {
    await pg.open();
    await pg.addComponent('app');
    await pg.importFile.setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{nope') });
    await expect(pg.toasts.last()).toContainText('الملف مش JSON سليم');
    await expect(pg.nodes).toHaveCount(2);
  });
});
