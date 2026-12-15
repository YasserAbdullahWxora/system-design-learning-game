import { test, expect } from '../support/fixtures';

test.describe('T-082: WebSocket Gateway and Push Notification cards', () => {
  test('both are in the palette and can be added to the board', async ({ pg }) => {
    await pg.showComponents();
    await expect(pg.paletteItem('wsgateway')).toContainText('WebSocket Gateway');
    await expect(pg.paletteItem('push')).toContainText('Push Notification');
    await pg.addComponent('wsgateway');
    await pg.addComponent('push');
    await expect(pg.node('wsgateway')).toHaveCount(1);
    await expect(pg.node('push')).toHaveCount(1);
  });
});
