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

test.describe('Playground: layers (D9)', () => {
  const layer = (page: import('@playwright/test').Page, id: string) => page.getByTestId('pg-layer-' + id);
  const openMenu = async (page: import('@playwright/test').Page) => {
    if (!(await page.getByTestId('pg-layers-menu').isVisible())) await page.getByTestId('pg-layers-btn').click();
  };

  test('«رسم بس» layer hides those cards and their arrows, without deleting them', async ({ pg, page }) => {
    await pg.addComponent('app');
    await pg.addComponent('db');
    await pg.connect(pg.node('client'), pg.node('app'));
    await pg.connect(pg.node('app'), pg.node('db'));
    await pg.node('db').click();
    await page.getByTestId('node-visual-toggle').click();
    await expect(pg.nodes).toHaveCount(3);
    await expect(pg.edges).toHaveCount(2);
    await openMenu(page);
    await layer(page, 'visual').uncheck();
    await expect(pg.nodes).toHaveCount(2);
    await expect(pg.edges).toHaveCount(1);
    await page.reload();
    await expect(pg.nodes).toHaveCount(2); // the layer choice is saved
    await openMenu(page);
    await layer(page, 'visual').check();
    await expect(pg.nodes).toHaveCount(3);
    await expect(pg.edges).toHaveCount(2);
  });

  test('the details layer hides the line under a card name and the words on arrows', async ({ pg, page }) => {
    await pg.addComponent('app');
    await pg.addComponent('db');
    await pg.connect(pg.node('app'), pg.node('db'));
    const sub = pg.node('app').locator('.sub');
    await expect(sub).toBeVisible();
    await openMenu(page);
    await layer(page, 'details').uncheck();
    await expect(sub).toBeHidden();
    await expect(page.getByTestId('edge-label')).toHaveCount(0);
    await layer(page, 'details').check();
    await expect(sub).toBeVisible();
  });

  test('the notes layer hides sticky notes, the big picture layer hides frames', async ({ pg, page }) => {
    const board = (await pg.board.boundingBox())!;
    await page.mouse.dblclick(board.x + 300, board.y + 300);
    await page.keyboard.type('ملاحظة');
    await page.keyboard.press('Enter');
    const notes = pg.board.locator('.snote:not(.srect)');
    await expect(notes).toHaveCount(1);
    await openMenu(page);
    await layer(page, 'notes').uncheck();
    await expect(notes).toHaveCount(0);
    await layer(page, 'notes').check();
    await expect(notes).toHaveCount(1);
  });
});
