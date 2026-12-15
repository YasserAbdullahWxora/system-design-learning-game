import { test, expect } from '../support/fixtures';
import { target } from '../support/targets';

// T-081 (UAT friction #7): running the simulation keeps the user's zoom, and the result panel folds.
test.skip(target.name !== 'react', 'React app only');

test.describe('simulation keeps the zoom', () => {
  test('zoom and pan are the same before, during and after a run, even after repeated runs', async ({ pg, page }) => {
    await pg.addComponent('app');
    await page.keyboard.press('Escape');
    const hide = page.getByTestId('pg-library-hide');
    if (await hide.isVisible()) await hide.click();
    await pg.connect(pg.node('client'), pg.node('app'));
    const box = async () => (await pg.node('app').boundingBox())!;
    const before = await box();
    for (let i = 0; i < 3; i++) {
      await pg.live.click();
      await expect(pg.sim).toBeVisible();
      await page.waitForTimeout(600);
      const during = await box();
      expect(during.width, 'zoom while running').toBeCloseTo(before.width, 0);
      expect(Math.abs(during.x - before.x), 'pan while running').toBeLessThan(4);
      await pg.stopSim();
      await page.waitForTimeout(600);
      const after = await box();
      expect(after.width).toBeCloseTo(before.width, 0);
      expect(Math.abs(after.x - before.x)).toBeLessThan(4);
    }
  });

  test('the result panel folds and unfolds, and remembers it', async ({ pg, page }) => {
    await pg.addComponent('app');
    await page.keyboard.press('Escape');
    await pg.connect(pg.node('client'), pg.node('app'));
    await pg.live.click();
    await expect(pg.sim).toBeVisible();
    const full = (await pg.sim.boundingBox())!;
    await page.getByTestId('pg-sim-fold').click();
    await expect(pg.sim).toHaveAttribute('data-folded', 'true');
    await expect(pg.metrics).toBeHidden();
    expect((await pg.sim.boundingBox())!.height).toBeLessThan(full.height / 2);
    await page.reload();
    await pg.live.click();
    await expect(pg.sim).toBeVisible();
    await expect(pg.sim).toHaveAttribute('data-folded', 'true');
    await page.getByTestId('pg-sim-fold').click();
    await expect(pg.metrics).toBeVisible();
  });
});
