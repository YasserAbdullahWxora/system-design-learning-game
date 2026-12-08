import { test, expect, seedReturningLearner, target } from '../support/fixtures';

/* Each top-level screen opens without page errors. The React port replaces these one by one. */
for (const [name, path] of Object.entries(target.paths)) {
  test(`${name} opens without errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await seedReturningLearner(page);
    await page.goto(path);
    await expect(page.locator('#app, [data-testid="app-root"]').first()).not.toBeEmpty();
    expect(errors).toEqual([]);
  });
}
