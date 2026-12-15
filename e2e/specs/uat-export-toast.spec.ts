import { test, expect } from '../support/fixtures';
import { target } from '../support/targets';

// T-084 (UAT friction #9): after an export the user sees a toast with the file name.
test.skip(target.name !== 'react', 'React app only');

test.describe('export toast', () => {
  for (const fmt of ['png', 'svg', 'pdf'] as const) {
    test(`${fmt}: download happens and the toast names the file`, async ({ pg, page }) => {
      await pg.addComponent('app');
      await page.getByTestId('pg-export-image').click();
      const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('pg-export-' + fmt).click()]);
      const file = dl.suggestedFilename();
      expect(file.endsWith('.' + fmt)).toBe(true);
      await expect(pg.toasts.last()).toContainText('اتنزّل ' + file);
    });
  }
});
