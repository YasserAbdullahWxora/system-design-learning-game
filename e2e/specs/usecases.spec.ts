import { test, expect } from '../support/fixtures';
import { USE_CASES } from '../support/usecases';
import { target } from '../support/targets';

test.describe('Playground: use cases', () => {
  test('the library lists the blank board and every use case with its level', async ({ pg }) => {
    await pg.showUseCases();
    // React also ships five more (chat, payments, search, notifications, ride), four other solutions and three incidents: templates.spec.ts
    await expect(pg.useCases).toHaveCount(USE_CASES.length + 1 + (target.name === 'react' ? 12 : 0));
    for (const uc of USE_CASES) {
      const row = pg.useCase(uc.id);
      await expect(row).toContainText(uc.title);
      await expect(row).toContainText(uc.en);
      await expect(row).toContainText(uc.level);
    }
  });

  for (const uc of USE_CASES) {
    test(`loads «${uc.en}» onto the board`, async ({ pg }) => {
      await pg.loadUseCase(uc.id);
      await expect(pg.nodes).toHaveCount(uc.nodes);
      await expect(pg.edges).toHaveCount(target.name === 'legacy' ? uc.legacyEdges : uc.edges);
      for (const t of uc.types) await expect(pg.node(t).first()).toBeAttached();
      await expect(pg.useCase(uc.id)).toHaveClass(/\bon\b/); // selected row expands with its notes
      await expect(pg.useCase(uc.id).locator('li').first()).toBeVisible();
      await expect(pg.toasts.last()).toContainText(uc.title);
    });
  }

  test('a loaded use case sets its own traffic and survives a reload', async ({ pg, page }) => {
    await pg.loadUseCase('shortener');
    if (target.name === 'legacy') {
      await pg.openSim();
      await expect(pg.traffic.locator('select').first()).toHaveValue('custom');
    }
    await page.reload();
    await expect(pg.nodes).toHaveCount(9);
    await pg.showUseCases();
    await expect(pg.useCase('shortener')).toHaveClass(/\bon\b/);
  });

  test('undo after loading a use case brings the previous board back', async ({ pg, page }) => {
    await pg.addComponent('app');
    await pg.loadUseCase('blog');
    await expect(pg.nodes).toHaveCount(3);
    await page.keyboard.press('ControlOrMeta+z');
    await expect(pg.nodes).toHaveCount(2);
    await expect(pg.node('app')).toHaveCount(1);
    await expect(pg.node('db')).toHaveCount(0);
  });

  test('«بورد فاضية» clears the board back to the user only', async ({ pg }) => {
    await pg.loadUseCase('feed');
    await pg.showUseCases();
    await pg.useCase('').click();
    await expect(pg.nodes).toHaveCount(1);
    await expect(pg.node('client')).toBeVisible();
  });

  test('every use case gives a real verdict under its own load', async ({ pg }) => {
    for (const uc of USE_CASES) {
      await pg.loadUseCase(uc.id);
      await pg.openSim();
      await expect(pg.metric('نجاح الطلبات')).toHaveText(/^\d+%$/);
      await expect(pg.verdict.locator('.pg-verdict')).not.toHaveClass(/none/);
      if (target.name === 'react') await pg.stopSim();
    }
  });
});
