import { readFile } from 'node:fs/promises';
import { expect, test } from '../support/fixtures';
import { target } from '../support/targets';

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
});
