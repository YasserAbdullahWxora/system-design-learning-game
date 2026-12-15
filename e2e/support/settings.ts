import type { Page } from '@playwright/test';

/** The card bar shows name / Duplicate / Delete / «Settings»; the settings list opens on demand (and stays open while the same card is selected). */
export async function openSettings(page: Page) {
  if (!(await page.getByTestId('node-sheet').isVisible())) await page.getByTestId('node-settings').click();
}
