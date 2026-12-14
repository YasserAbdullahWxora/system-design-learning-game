import { expect, test } from '../support/fixtures';
import { target } from '../support/targets';

/* «سيستم حقيقي» (docs/plan-playground-product.md, C12 / C15 – C20). New in React only: legacy is frozen. */
test.describe('Real system', () => {
  test.skip(target.name !== 'react', 'the real-system tasks are React only');

  test('C16: Auto turns a card into min..max instances, the panel says what the spike asks for, and it is saved', async ({ pg, page }) => {
    await pg.open();
    await pg.loadUseCase('blog');
    await pg.node('app').first().click({ force: true });
    await page.getByTestId('cfg-autoscale').click();
    await expect(page.getByTestId('cfg-instances')).toHaveCount(0);
    await page.getByTestId('cfg-as-max').fill('30');
    await page.getByTestId('cfg-as-max').press('Enter');
    await page.getByTestId('cfg-as-warmup').fill('45');
    await page.getByTestId('cfg-as-warmup').press('Enter');
    await expect(pg.node('app').first().getByTestId('node-instances')).toHaveText(/×1–30/);
    const saved = await pg.savedBoard();
    expect(saved.nodes.find((n: { type: string }) => n.type === 'app')).toMatchObject({ autoscale: { min: 1, max: 30, warmup: 45 } });
    await pg.live.click();
    const row = page.getByTestId('pg-scaling-row');
    await expect(row).toHaveCount(1);
    await expect(row).toContainText('45');
    await page.reload();
    await expect(pg.node('app').first().getByTestId('node-instances')).toHaveText(/×1–30/);
    // turning it off goes back to plain instances
    await pg.node('app').first().click({ force: true });
    await page.getByTestId('cfg-autoscale').click();
    await expect(page.getByTestId('cfg-instances')).toBeVisible();
    expect((await pg.savedBoard()).nodes.find((n: { type: string }) => n.type === 'app').autoscale).toBeUndefined();
  });
});
