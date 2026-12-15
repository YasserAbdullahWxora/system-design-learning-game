import { expect, test } from '../support/fixtures';
import { target } from '../support/targets';
import { openSettings } from '../support/settings';

/* T-080: the region is picked from a list, outside «متقدم», with «غير ذلك» for free text. */
test.describe('Region picker', () => {
  test.skip(target.name !== 'react', 'React only');

  test('picked from a list, visible without opening «متقدم»; «غير ذلك» takes free text', async ({ pg, page }) => {
    await pg.open();
    await pg.loadUseCase('blog');
    await pg.node('app').first().click({ force: true });
    await openSettings(page);
    const sel = page.getByTestId('cfg-region');
    await expect(sel).toBeVisible();
    await expect(page.getByTestId('node-config-more')).toHaveCount(0);
    await sel.selectOption('eu-west');
    expect((await pg.savedBoard()).nodes.find((n: { type: string }) => n.type === 'app')).toMatchObject({ region: 'eu-west' });
    await sel.selectOption('__other');
    await page.getByTestId('cfg-region-other').fill('mars-north-9');
    await page.getByTestId('cfg-region-other').press('Enter');
    expect((await pg.savedBoard()).nodes.find((n: { type: string }) => n.type === 'app')).toMatchObject({ region: 'mars-north-9' });
    await expect(sel).toHaveValue('__other');
    await expect(page.getByTestId('cfg-region-other')).toHaveValue('mars-north-9');
  });
});
