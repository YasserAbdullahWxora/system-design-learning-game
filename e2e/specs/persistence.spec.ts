import { expect, test } from '../support/fixtures';
import { PlaygroundPage } from '../pages/playground';
import { target } from '../support/targets';

/* D6: saving is never silent (storage full, two tabs). React only: legacy is frozen. */
test.describe('Saving never fails silently', () => {
  test.skip(target.name !== 'react', 'React only');

  test('storage full: the student is told, and told again when it works', async ({ pg, page }) => {
    await expect(page.getByTestId('storage-banner')).toHaveCount(0);
    await page.evaluate(() => {
      const set = Storage.prototype.setItem;
      (window as unknown as { __set: typeof set }).__set = set;
      Storage.prototype.setItem = function (k: string, v: string) {
        if (k.startsWith('sd3:board:')) throw new DOMException('full', 'QuotaExceededError');
        return set.call(this, k, v);
      };
    });
    await pg.addComponent('app');
    await expect(page.getByTestId('storage-full')).toBeVisible();
    await page.evaluate(() => {
      Storage.prototype.setItem = (window as unknown as { __set: Storage['setItem'] }).__set;
    });
    await pg.addComponent('db');
    await expect(page.getByTestId('storage-banner')).toHaveCount(0);
    await page.reload();
    await expect(pg.nodes).toHaveCount(3);
  });

  test('two tabs: the second does not overwrite the first, and the student picks a side', async ({ pg, page, context }) => {
    const other = await context.newPage();
    const pg2 = new PlaygroundPage(other);
    await pg2.open();

    await pg.addComponent('app');
    await expect(pg.nodes).toHaveCount(2);
    // tab 2 hears about it, shows the choice, and edits nothing until the student chooses
    await expect(other.getByTestId('storage-conflict')).toBeVisible();
    await pg2.addComponent('db');
    const saved = await pg.savedBoard();
    expect(saved.nodes.map((n: { type: string }) => n.type).sort()).toEqual(['app', 'client']);

    await other.getByTestId('storage-adopt').click();
    await expect(other.getByTestId('storage-banner')).toHaveCount(0);
    await expect(pg2.nodes).toHaveCount(2);
    await pg2.addComponent('cache');
    await expect(pg2.nodes).toHaveCount(3);

    // now tab 1 is the stale one: keeping its own board wins
    await expect(page.getByTestId('storage-conflict')).toBeVisible();
    await page.getByTestId('storage-keep').click();
    await expect(page.getByTestId('storage-banner')).toHaveCount(0);
    await page.reload();
    await expect(pg.nodes).toHaveCount(2);
  });

  /* D8: the UI crashes, the board stays */
  test('a crash shows the error screen, the board is intact, and retry brings it back', async ({ pg, page }) => {
    await pg.addComponent('app');
    await pg.addComponent('db');
    const before = await pg.savedBoard();
    await page.evaluate(() => window.dispatchEvent(new Event('sd:test-crash')));
    await expect(page.getByTestId('crash-screen')).toBeVisible();
    expect(await pg.savedBoard()).toEqual(before);
    await page.getByTestId('crash-retry').click();
    await expect(pg.nodes).toHaveCount(3);
  });

  test('after a failed retry, a fresh board is offered and the crashed board stays in the list', async ({ pg, page }) => {
    await pg.addComponent('app');
    await page.evaluate(() => window.dispatchEvent(new Event('sd:test-crash')));
    await expect(page.getByTestId('crash-fresh')).toHaveCount(0);
    await page.getByTestId('crash-retry').click();
    await page.evaluate(() => window.dispatchEvent(new Event('sd:test-crash')));
    await page.getByTestId('crash-fresh').click();
    await expect(pg.shell).toBeVisible();
    await expect(pg.nodes).toHaveCount(1);
    const boards = await page.evaluate(() => JSON.parse(localStorage.getItem('sd3:boards')!).boards.length);
    expect(boards).toBe(2);
  });
});
