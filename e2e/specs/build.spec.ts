import { expect, test } from '@playwright/test';
import { seedReturningLearner } from '../support/fixtures';
import { target } from '../support/targets';

/* «ابني»: the chat with Yehia while drawing. React only (legacy is frozen). */
test.describe('Build: the chat beside the board', () => {
  test.skip(target.name !== 'react', 'the Build chat drawer is React only');

  test('«اسأل يحيى» slides the chat in; a board click or «خلاص فهمت» hides it; pinned, it stays and is remembered', async ({ page }) => {
    await seedReturningLearner(page);
    await page.goto(target.baseURL + '/#/build/t108');
    await page.getByTestId('build-go-draw').click();
    const drawer = page.getByTestId('build-chat-drawer');
    const open = page.getByTestId('build-back-ask');
    await expect(drawer).not.toHaveClass(/\bopen\b/);

    // open → it shows what was said and the questions; «خلاص فهمت» closes it
    await open.click();
    await expect(drawer).toHaveClass(/\bopen\b/);
    await expect(drawer.getByTestId('build-chat')).toBeVisible();
    await expect(drawer.getByTestId('build-questions')).toBeVisible();
    await page.getByTestId('build-chat-done').click();
    await expect(drawer).not.toHaveClass(/\bopen\b/);

    // a click on the board → back to drawing, the chat slides away
    await open.click();
    await expect(drawer).toHaveClass(/\bopen\b/);
    const board = page.getByTestId('build-board-canvas');
    const box = (await board.boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.85);
    await expect(drawer).not.toHaveClass(/\bopen\b/);

    // pinned: a board click keeps it, the board moves over, and it is still open after a reload
    await open.click();
    await page.getByTestId('build-chat-pin').click();
    await expect(page.locator('.bx-cv')).toHaveClass(/\bdocked\b/);
    await page.mouse.click(box.x + box.width * 0.7, box.y + box.height * 0.85);
    await expect(drawer).toHaveClass(/\bopen\b/);
    await page.reload();
    await expect(page.getByTestId('build-chat-drawer')).toHaveClass(/\bopen\b/);

    // asking from the pinned chat: the answer lands in the chat
    const q = page.getByTestId('build-questions').locator('.bx-q').first();
    const msgs = page.getByTestId('build-chat').locator('.bx-msg');
    const before = await msgs.count();
    await q.click();
    await expect.poll(() => msgs.count()).toBeGreaterThan(before);

    // «خلاص فهمت» unpins and closes
    await page.getByTestId('build-chat-done').click();
    await expect(page.getByTestId('build-chat-drawer')).not.toHaveClass(/\bopen\b/);
    await expect(page.locator('.bx-cv')).not.toHaveClass(/\bdocked\b/);
  });
});
