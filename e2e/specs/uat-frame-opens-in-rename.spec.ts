import { test, expect } from '../support/fixtures';
import { target } from '../support/targets';

// T-085 (UAT friction #6): a new frame opens straight in rename, Escape keeps it, the hint shows once.
test.skip(target.name !== 'react', 'React app only');

async function drawFrame(pg: any, page: any, x: number, y: number) {
  await pg.board.locator('[data-tool="rect"]').first().click();
  const b = (await pg.board.boundingBox())!;
  await page.mouse.move(b.x + x, b.y + y);
  await page.mouse.down();
  await page.mouse.move(b.x + x + 260, b.y + y + 180, { steps: 5 });
  await page.mouse.up();
}

test.describe('new frame opens in rename', () => {
  test('draw a frame and type its name with no double-click', async ({ pg, page }) => {
    await drawFrame(pg, page, 300, 200);
    const title = pg.board.locator('.snote.srect.editing .st');
    await expect(title).toBeVisible();
    await page.keyboard.type('Order Service');
    await page.keyboard.press('Enter');
    await expect(pg.board.locator('.snote.srect .st').first()).toHaveText('Order Service');
    await expect(pg.board.getByTestId('frame-rename-hint')).toBeVisible();
  });

  test('Escape keeps the frame and gives it a default name; the hint shows once', async ({ pg, page }) => {
    await drawFrame(pg, page, 300, 200);
    await page.keyboard.press('Escape');
    const frames = pg.board.locator('.snote.srect');
    await expect(frames).toHaveCount(1);
    await expect(frames.first().locator('.st')).toHaveText('Frame 1');
    await expect(pg.board.getByTestId('frame-rename-hint')).toBeVisible();
    await drawFrame(pg, page, 300, 450);
    await page.keyboard.press('Enter');
    await expect(pg.board.locator('.snote.srect')).toHaveCount(2);
    await expect(pg.board.locator('.snote.srect .st').nth(1)).toHaveText('Frame 2');
    await expect(pg.board.getByTestId('frame-rename-hint')).toHaveCount(0);
  });
});
