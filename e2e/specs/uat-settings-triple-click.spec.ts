import { test, expect } from '../support/fixtures';
import { target } from '../support/targets';
import { openSettings } from '../support/settings';

// T-087 (UAT friction #5): clicks inside the open card bar are not "outside" clicks.
// A double/triple click there used to reach the board's double-click (drop a sticky note), which took the selection and closed the bar.
test.skip(target.name !== 'react', 'React app only');

test.describe('settings bar keeps open on clicks inside it', () => {
  test.beforeEach(async ({ pg, page }) => {
    await pg.open();
    await pg.addComponent('app');
    await pg.node('app').click({ force: true });
    await openSettings(page);
  });

  test('triple-click on a field selects the number and the bar stays open', async ({ pg, page }) => {
    const inst = page.getByTestId('cfg-instances');
    await inst.click({ clickCount: 3 });
    await expect(page.getByTestId('node-bar')).toHaveClass(/open/);
    await expect(inst).toBeFocused();
    await page.keyboard.type('4'); // the old «1» was selected, so it becomes 4 (not 14)
    await page.keyboard.press('Enter');
    await expect(pg.node('app').getByTestId('node-instances')).toHaveText('×4');
    await expect(pg.board.locator('.snote')).toHaveCount(0);
  });

  test('double-click on a field or on a row label drops no note and keeps the bar', async ({ pg, page }) => {
    const bar = page.getByTestId('node-bar');
    for (const el of [page.getByTestId('cfg-instances'), page.getByTestId('cfg-capacity'), page.locator('.nb-f span').first()]) {
      await el.dblclick();
      await expect(bar).toBeVisible();
      await expect(pg.board.locator('.snote')).toHaveCount(0);
    }
  });

  test('drag-selecting the text inside a field keeps the bar open', async ({ page }) => {
    const inst = page.getByTestId('cfg-instances');
    const b = (await inst.boundingBox())!;
    await page.mouse.move(b.x + 3, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width - 3, b.y + b.height / 2, { steps: 4 });
    await page.mouse.up();
    await expect(page.getByTestId('node-bar')).toHaveClass(/open/);
  });
});
