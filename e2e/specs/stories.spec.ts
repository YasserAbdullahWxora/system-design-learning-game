import { test, expect } from '../support/fixtures';
import { target } from '../support/targets';

/* B4: two solutions of one use case, compared with before / after (C10). B6: incidents that open broken with a story,
   and the gallery's kind filter. React only. */
test.describe('Playground: other solutions and incidents', () => {
  test.skip(target.name !== 'react', 'templates are React only');

  test('the gallery filters by kind', async ({ pg, page }) => {
    await pg.showUseCases();
    await page.getByTestId('pg-tpl-kind').selectOption('incident');
    await expect(pg.useCases).toHaveCount(4); // «بورد فاضية» stays
    for (const id of ['incident-stampede', 'incident-retry', 'incident-region']) await expect(pg.useCase(id)).toBeVisible();
    await expect(pg.useCase('incident-retry').getByTestId('pg-usecase-kind')).toHaveText('Incident');
    await page.getByTestId('pg-tpl-kind').selectOption('solution');
    await expect(pg.useCases).toHaveCount(5);
    await expect(pg.useCase('shop-cheap').getByTestId('pg-usecase-kind')).toHaveText('حل رخيص');
    await page.getByTestId('pg-tpl-reset').click();
    await page.getByTestId('pg-tpl-search').fill('retry');
    await expect(pg.useCase('incident-retry')).toBeVisible();
  });

  test('an incident opens with its story and source, already failing, and the fix makes it pass', async ({ pg, page }) => {
    await pg.loadUseCase('incident-stampede');
    await expect(page.getByTestId('pg-incident-story')).toContainText('الـ Cache');
    await expect(page.getByTestId('pg-incident-source')).toContainText('Facebook');
    await expect(pg.nodes).toHaveCount(7);
    await pg.openSim();
    await expect(page.getByTestId('pg-requirements')).toContainText('0/3');
    // the fix: a Cache between the App Servers and the Database
    await pg.stopSim();
    await pg.addComponent('cache');
    const cache = pg.node('cache');
    for (const a of await pg.node('app').all()) await pg.connect(a, cache);
    await pg.live.click();
    await expect(page.getByTestId('pg-requirements')).toContainText('3/3');
  });

  test('two solutions of one use case: pin the cheap one, open the robust one, and the panel says what it did', async ({ pg, page }) => {
    await pg.loadUseCase('shortener');
    await expect(page.getByTestId('pg-solution')).toHaveCount(3);
    await page.getByTestId('pg-solution').and(page.locator('[data-id="shortener-cheap"]')).click();
    await expect(pg.nodes).toHaveCount(8);
    await pg.live.click();
    await expect(page.getByTestId('pg-requirements')).toContainText('2/3');
    await page.getByTestId('pg-pin').click();
    await pg.stopSim();
    await page.getByTestId('pg-solution').and(page.locator('[data-id="shortener-robust"]')).click();
    await expect(pg.nodes).toHaveCount(11);
    await pg.live.click();
    await expect(page.getByTestId('pg-requirements')).toContainText('3/3');
    await expect(page.getByTestId('pg-compare-change')).toContainText('Load Balancer');
    await expect(page.locator('[data-testid="pg-compare-delta"][data-key="spof"]')).toBeVisible();
    await expect(page.locator('[data-testid="pg-compare-delta"][data-key="cost"]')).toHaveText(/التكلفة \+\$\d+/);
  });
});
