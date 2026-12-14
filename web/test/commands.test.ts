/* D15: what the command palette finds. */
import { describe, expect, it } from 'vitest'
import { filterCommands, norm, type Command } from '@/features/playground/commands'

const c = (id: string, title: string, extra: Partial<Command> = {}): Command => ({ id, title, group: 'g', run: () => {}, ...extra })
const list = [c('a', 'ضيف Database'), c('b', 'مود Simulation'), c('c', 'نزّل PDF', { words: 'export' }), c('d', 'اعرض التصميم', { enabled: false }), c('e', 'ضيف Queue')]

describe('filterCommands', () => {
  it('shows everything that can run when the box is empty', () => expect(filterCommands(list, '').map((x) => x.id)).toEqual(['a', 'b', 'c', 'e']))
  it('never shows a command that cannot run now', () => expect(filterCommands(list, 'اعرض')).toEqual([]))
  it('needs every word, in any order, and ignores case', () => {
    expect(filterCommands(list, 'database ضيف').map((x) => x.id)).toEqual(['a'])
    expect(filterCommands(list, 'SIMULATION').map((x) => x.id)).toEqual(['b'])
  })
  it('finds a command by its extra words', () => expect(filterCommands(list, 'export').map((x) => x.id)).toEqual(['c']))
  it('puts a title that starts with the word first', () => {
    const l = [c('x', 'ابحث عن queue'), c('y', 'queue جديدة')]
    expect(filterCommands(l, 'queue').map((r) => r.id)).toEqual(['y', 'x'])
  })
})
describe('norm', () => {
  it('treats Arabic letter variants and marks as the same', () => {
    expect(norm('أضِف')).toBe(norm('اضف'))
    expect(norm('مدرسة')).toBe(norm('مدرسه'))
  })
})
