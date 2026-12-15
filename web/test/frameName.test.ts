import { describe, expect, it } from 'vitest'
import { defaultFrameName } from '../src/core/frames'

describe('defaultFrameName', () => {
  it('starts at Frame 1', () => expect(defaultFrameName([])).toBe('Frame 1'))
  it('counts named frames already on the board (Mermaid import)', () => expect(defaultFrameName(['API', 'Data', 'Edge'])).toBe('Frame 4'))
  it('skips a taken name', () => expect(defaultFrameName(['Frame 2', 'x'])).toBe('Frame 3'))
  it('ignores empty titles', () => expect(defaultFrameName(['', '  '])).toBe('Frame 1'))
})
