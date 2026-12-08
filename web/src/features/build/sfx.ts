/* Build screen assets and sounds (public/assets/story). */
import { readJSON } from '@/app/usePersistedState'

const BASE = import.meta.env.BASE_URL
export const asset = (p: string) => BASE + 'assets/story/' + p

/** The review's sounds (assets/story/sfx). Muted by the game's sound toggle (sd:muted). */
export function sfx(name: 'stamp' | 'tada' | 'sparkle' | 'boing' | 'correct' | 'click' | 'plop', vol = 0.5) {
  try {
    if (readJSON<number>('sd:muted') === 1) return
    const a = new Audio(asset('sfx/' + name + '.mp3'))
    a.volume = vol
    a.play().catch(() => {})
  } catch {
    /* no audio */
  }
}
