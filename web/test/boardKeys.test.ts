import { describe, expect, it } from 'vitest';
import { toolKeyBlocked } from '@/core/boardKeys.ts';

/* T-099: with the connect tool on, a digit belongs to the connect picker; with no picker it keeps the tool (T-074). */
describe('toolKeyBlocked', () => {
  it('blocks every digit while the connect tool is on', () => {
    for (let d = 0; d <= 9; d++) {
      expect(toolKeyBlocked('Digit' + d, 'connect')).toBe(true);
      expect(toolKeyBlocked('Numpad' + d, 'connect')).toBe(true);
    }
  });
  it('still lets the letters and the other tools switch', () => {
    for (const code of ['KeyV', 'KeyH', 'KeyR', 'KeyT', 'KeyE', 'KeyC']) expect(toolKeyBlocked(code, 'connect')).toBe(false);
    for (const tool of ['select', 'hand', 'rect', 'note', 'eraser']) expect(toolKeyBlocked('Digit1', tool)).toBe(false);
  });
});
