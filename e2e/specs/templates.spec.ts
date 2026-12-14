import { test, expect } from '../support/fixtures';
import { target } from '../support/targets';

/* Templates (Track B): opening one fills the drawing, the requirements and the «تقدير» numbers; the brief; the gallery's
   search and filters; saving the board as a template of your own. React only. */
test.describe('Playground: templates', () => {
  test.skip(target.name !== 'react', 'templates are React only');

  test('the new use cases are in the library', async ({ pg }) => {
    await pg.showUseCases();
    for (const [id, title] of [['chat', 'تطبيق شات'], ['payments', 'نظام دفع'], ['search', 'محرك بحث'], ['notifications', 'نظام إشعارات'], ['ride', 'طلب مشاوير']]) {
      await expect(pg.useCase(id)).toContainText(title);
    }
  });

  test('opening a template fills the drawing, its requirements, its brief and its own «تقدير» numbers', async ({ pg, page }) => {
    await pg.loadUseCase('chat');
    await expect(pg.nodes).toHaveCount(14);
    // the requirements and the brief, in the library
    await expect(page.getByTestId('pg-usecase-requirements').locator('li')).toHaveCount(4);
    await expect(page.getByTestId('pg-usecase-brief')).toContainText('Functional');
    await expect(page.getByTestId('pg-usecase-brief')).toContainText('Non-functional');
    await expect(page.getByTestId('pg-usecase-scale')).toContainText('1M');
    await expect(page.getByTestId('pg-usecase-rw')).toContainText('1 : 2');
    // the «تقدير» numbers are the template's, not the defaults
    await page.getByTestId('pg-tab-estimate').click();
    await expect(page.getByTestId('est-dau')).toHaveValue('1000000');
    await expect(page.getByTestId('est-writesPerUser')).toHaveValue('40');
    // another template brings other numbers, and the numbers are saved with the board
    await pg.loadUseCase('blog');
    await page.getByTestId('pg-tab-estimate').click();
    await expect(page.getByTestId('est-dau')).toHaveValue('5000');
    await expect.poll(async () => (await pg.savedBoard())?.estimate?.dau).toBe(5000);
    // the requirements are checked while traffic runs
    await pg.loadUseCase('chat');
    await pg.openSim();
    await expect(page.getByTestId('pg-requirements')).toBeVisible();
    await expect(page.getByTestId('pg-requirements')).toContainText('3/4');
  });

  test('the gallery searches and filters by size, level and pattern', async ({ pg, page }) => {
    await pg.showUseCases();
    await expect(pg.useCases).toHaveCount(18);
    await page.getByTestId('pg-tpl-search').fill('شات');
    await expect(pg.useCases).toHaveCount(2); // «بورد فاضية» stays
    await expect(pg.useCase('chat')).toBeVisible();
    await page.getByTestId('pg-tpl-reset').click();
    await page.getByTestId('pg-tpl-pattern').selectOption('read-heavy');
    await expect(pg.useCase('shortener')).toBeVisible();
    await expect(pg.useCase('search')).toBeVisible();
    await expect(pg.useCases).toHaveCount(6); // + the two shortener solutions and the stampede incident
    await page.getByTestId('pg-tpl-size').selectOption('small');
    await expect(page.getByTestId('pg-tpl-empty')).toBeVisible();
    await page.getByTestId('pg-tpl-reset').click();
    await page.getByTestId('pg-tpl-level').selectOption('سهل');
    await expect(pg.useCase('blog')).toBeVisible();
    await expect(pg.useCases).toHaveCount(2);
  });

  test('save the board as a template with your requirements, open it later, delete it', async ({ pg, page }) => {
    await pg.loadUseCase('blog');
    await pg.showUseCases();
    await page.getByTestId('pg-tpl-save').click();
    await page.getByTestId('pg-tpl-name').fill('مدونتي');
    await page.getByTestId('pg-tpl-form-level').selectOption('سهل');
    await page.getByTestId('pg-tpl-form-pattern').selectOption('read-heavy');
    // the blog's three requirements are ticked; drop the components one and add «background»
    const kind = (k: string) => page.locator(`[data-testid="pg-tpl-req"][data-kind="${k}"]`);
    await expect(kind('components')).toBeChecked();
    await kind('components').uncheck();
    await kind('spof').check();
    await page.getByTestId('pg-tpl-confirm').click();
    await expect(pg.toasts.last()).toContainText('اتحفظ الـ template');
    const mine = pg.useCases.filter({ hasText: 'مدونتي' });
    await expect(mine).toHaveCount(1);
    await expect(mine).toContainText('بتاعي');
    await expect(page.getByTestId('pg-usecase-requirements').locator('li')).toHaveCount(3);
    // start another board, change the numbers, then open the template: drawing, requirements and numbers come back
    await pg.loadUseCase('chat');
    await expect(pg.nodes).toHaveCount(14);
    await page.reload();
    await pg.showUseCases();
    await pg.useCases.filter({ hasText: 'مدونتي' }).click();
    await expect(pg.nodes).toHaveCount(3);
    await expect(page.getByTestId('pg-usecase-requirements')).toContainText('مفيش SPOF');
    await page.getByTestId('pg-tab-estimate').click();
    await expect(page.getByTestId('est-dau')).toHaveValue('5000');
    // delete it
    await pg.showUseCases();
    page.once('dialog', (d) => d.accept());
    await page.getByTestId('pg-tpl-delete').click();
    await expect(pg.useCases.filter({ hasText: 'مدونتي' })).toHaveCount(0);
  });

  test('«احفظ كـ template» waits for a drawing', async ({ pg, page }) => {
    await pg.showUseCases();
    await expect(page.getByTestId('pg-tpl-save')).toBeDisabled();
  });
});
