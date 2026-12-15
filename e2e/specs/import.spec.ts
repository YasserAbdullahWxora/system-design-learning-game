import { readFile } from 'node:fs/promises';
import { expect, test } from '../support/fixtures';
import { target } from '../support/targets';
import { openSettings } from '../support/settings';

/* D4 + D5: Mermaid in and out, draw.io and Excalidraw files in (React only). */
test.describe('Import and Mermaid export', () => {
  test.skip(target.name !== 'react', 'import is React only');

  const MERMAID = 'flowchart LR\n  U[User] --> LB[Load Balancer] --> A[App Server] --> D[(Database)]\n  A -.-> X([Billing Gateway])';

  test('pasting a Mermaid flowchart builds the board; unknown names are «رسم بس»', async ({ pg, page }) => {
    await page.getByTestId('pg-import').click();
    await page.getByTestId('pg-import-text').fill(MERMAID);
    await page.getByTestId('pg-import-go').click();
    await expect(page.getByTestId('pg-import-dialog')).toHaveCount(0);
    await expect(pg.nodes).toHaveCount(5);
    await expect(pg.edges).toHaveCount(4);
    await expect(pg.node('lb')).toHaveCount(1);
    await expect(pg.node('db')).toHaveCount(1);
    await expect(pg.board.locator('[data-visual="1"]')).toHaveCount(1);
    await expect(pg.board.locator('[data-visual="1"]')).toContainText('Billing Gateway');
  });

  test('Mermaid export downloads a flowchart that imports back to the same board', async ({ pg, page }) => {
    await pg.loadUseCase('blog');
    const count = await pg.nodes.count();
    const edges = await pg.edges.count();
    await page.getByTestId('pg-export-image').click();
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('pg-export-mermaid').click()]);
    expect(download.suggestedFilename()).toBe('بورد-1.mmd');
    const text = await readFile(await download.path(), 'utf8');
    expect(text.startsWith('flowchart LR')).toBe(true);

    await pg.clear.click();
    await page.getByTestId('pg-import').click();
    await page.getByTestId('pg-import-text').fill(text);
    await page.getByTestId('pg-import-go').click();
    await expect(pg.nodes).toHaveCount(count);
    await expect(pg.edges).toHaveCount(edges);
  });

  test('importing an Excalidraw file; a shape converts into a component', async ({ pg, page }) => {
    const doc = {
      type: 'excalidraw',
      elements: [
        { id: 'a', type: 'rectangle', x: 0, y: 0, width: 140, height: 60 },
        { id: 'ta', type: 'text', x: 5, y: 5, width: 40, height: 20, text: 'Client', containerId: 'a' },
        { id: 'b', type: 'rectangle', x: 300, y: 0, width: 140, height: 60 },
        { id: 'tb', type: 'text', x: 305, y: 5, width: 40, height: 20, text: 'Orders', containerId: 'b' },
        { id: 'c', type: 'arrow', x: 140, y: 30, width: 160, height: 0, points: [[0, 0], [160, 0]], startBinding: { elementId: 'a' }, endBinding: { elementId: 'b' } },
      ],
    };
    await page.getByTestId('pg-import').click();
    await page.getByTestId('pg-import-file').setInputFiles({ name: 'orders.excalidraw', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(doc)) });
    await expect(page.getByTestId('pg-import-dialog')).toHaveCount(0);
    await expect(pg.nodes).toHaveCount(2);
    const shape = pg.board.locator('[data-visual="1"]');
    await expect(shape).toContainText('Orders');
    await shape.click();
    await openSettings(page);
    await page.getByTestId('node-convert').selectOption('db');
    await expect(pg.board.locator('[data-visual="1"]')).toHaveCount(0);
    await expect(pg.node('db')).toContainText('Orders');
  });

  test('a draw.io file imports', async ({ pg, page }) => {
    const xml = `<mxfile><diagram><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>
      <mxCell id="p" value="Payments" vertex="1" parent="1"><mxGeometry x="0" y="0" width="100" height="50" as="geometry"/></mxCell>
      <mxCell id="q" value="Ledger" vertex="1" parent="1"><mxGeometry x="200" y="0" width="100" height="50" as="geometry"/></mxCell>
      <mxCell id="e" edge="1" parent="1" source="p" target="q"><mxGeometry relative="1" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>`;
    await page.getByTestId('pg-import').click();
    await page.getByTestId('pg-import-file').setInputFiles({ name: 'pay.drawio', mimeType: 'text/xml', buffer: Buffer.from(xml) });
    await expect(pg.nodes).toHaveCount(3); // + the user the board always has
    await expect(pg.board.locator('[data-visual="1"]')).toHaveCount(2);
    await expect(pg.edges).toHaveCount(1);
  });

  test('a junk file shows a clear error and leaves the board alone', async ({ pg, page }) => {
    await pg.loadUseCase('blog');
    const count = await pg.nodes.count();
    await page.getByTestId('pg-import').click();
    await page.getByTestId('pg-import-file').setInputFiles({ name: 'x.excalidraw', mimeType: 'application/json', buffer: Buffer.from('{"nope":true}') });
    await expect(page.getByTestId('pg-import-error')).toContainText('Excalidraw');
    await page.getByTestId('pg-import-text').fill('hello there');
    await page.getByTestId('pg-import-go').click();
    await expect(page.getByTestId('pg-import-error')).toContainText('flowchart');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('pg-import-dialog')).toHaveCount(0);
    await expect(pg.nodes).toHaveCount(count);
  });
});
