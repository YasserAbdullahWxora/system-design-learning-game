import { test, expect } from '../support/fixtures';
import { target } from '../support/targets';

// D13 / D9 / D12: the view controls (mode, layers, minimap) and notes on components exist in the React app only.
test.skip(target.name !== 'react', 'React app only');

test.describe('Playground: design mode and minimap (D13)', () => {
  test('design mode hides the scoreboard and the dock; simulation brings them back', async ({ pg, page }) => {
    await pg.addComponent('app');
    await pg.connect(pg.node('client'), pg.node('app'));
    await expect(pg.live).toBeVisible();
    await page.getByTestId('pg-mode-design').click();
    await expect(pg.live).toBeHidden();
    await page.getByTestId('pg-mode-sim').click();
    await expect(pg.live).toBeVisible();
  });

  test('switching to design mode stops a running simulation, and the mode survives a reload', async ({ pg, page }) => {
    await pg.addComponent('app');
    await pg.connect(pg.node('client'), pg.node('app'));
    await pg.live.click();
    await expect(pg.sim).toBeVisible();
    await page.getByTestId('pg-mode-design').click();
    await expect(pg.sim).toBeHidden();
    await page.reload();
    await expect(pg.shell).toHaveClass(/mode-design/);
    await expect(pg.live).toBeHidden();
    await page.getByTestId('pg-mode-sim').click();
    await expect(pg.live).toContainText('شغّل');
  });

  test('the minimap shows the board and clicking it moves the view', async ({ pg, page }) => {
    await pg.addComponent('app');
    await pg.addComponent('db');
    await expect(page.getByTestId('minimap')).toHaveCount(0);
    await page.getByTestId('pg-minimap-toggle').click();
    const map = page.getByTestId('minimap');
    await expect(map).toBeVisible();
    const view = page.getByTestId('minimap-view');
    const before = await view.boundingBox();
    const box = (await map.boundingBox())!;
    await page.mouse.click(box.x + 5, box.y + 5);
    await expect.poll(async () => (await view.boundingBox())?.x).not.toBe(before?.x);
  });
});
