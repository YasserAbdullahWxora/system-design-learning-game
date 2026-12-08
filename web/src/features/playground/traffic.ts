/* Playground load settings (traffic mix, slider scale, peak), ported from legacy/js/playground.js. No React, no DOM. */
import type { Traffic, TrafficType } from '@/core'

export const TR: [TrafficType, string][] = [
  ['read', 'قراءة'],
  ['write', 'كتابة'],
  ['static', 'ملفات ثابتة'],
  ['upload', 'شغل تقيل'],
]
export const DEFAULT_TRAFFIC: Traffic = { static: 40, read: 80, write: 10, upload: 0 }

export type MixId = 'read' | 'bal' | 'write' | 'media' | 'custom'
export const MIXES: Record<MixId, { label: string; m?: Traffic }> = {
  read: { label: 'قراءة كتير (80% قراءة)', m: { static: 0.1, read: 0.8, write: 0.1, upload: 0 } },
  bal: { label: 'متوازن', m: { static: 0.25, read: 0.45, write: 0.25, upload: 0.05 } },
  write: { label: 'كتابة كتير', m: { static: 0.05, read: 0.3, write: 0.6, upload: 0.05 } },
  media: { label: 'ميديا ورفع ملفات', m: { static: 0.4, read: 0.2, write: 0.1, upload: 0.3 } },
  custom: { label: 'مخصص (لكل نوع لوحده)' },
}
export const SPIKES = [1, 1.3, 1.6, 2, 3, 5, 10]
export const FAR: [number, string][] = [
  [0, 'قريبين'],
  [40, 'متوسط'],
  [80, 'بعيد'],
  [150, 'بعيد جدا'],
]

/** slider 0..100 → 1..10,000 req/s (log scale) */
export const rpsOf = (v: number) => Math.max(1, Math.round(Math.pow(10, v / 25)))
export const vOf = (rps: number) => Math.max(0, Math.min(100, Math.round(25 * Math.log10(Math.max(1, rps)))))
export const sumTraffic = (t: Traffic) => (Object.keys(t) as TrafficType[]).reduce((a, k) => a + (+t[k] || 0), 0)

export function mixTraffic(mix: Exclude<MixId, 'custom'>, v: number): Traffic {
  const rps = rpsOf(v)
  const m = MIXES[mix].m!
  const t = {} as Traffic
  ;(Object.keys(m) as TrafficType[]).forEach((k) => (t[k] = Math.round(rps * m[k] * 100) / 100))
  return t
}

/** The load the student simulates (saved with the board in `sd2:playground` from step 5). */
export interface SimSettings {
  traffic: Traffic
  farMs: number
  spike: number
  mix: MixId
  /** the load slider (0..100) of a preset mix */
  v: number
}
export const DEFAULT_SIM: SimSettings = { traffic: mixTraffic('bal', 50), farMs: 0, spike: 1.3, mix: 'bal', v: 50 }

/** Move the load slider: a preset mix recomputes, «مخصص» keeps its proportions and scales the total. */
export function withLoad(s: SimSettings, v: number): SimSettings {
  if (s.mix !== 'custom') return { ...s, v, traffic: mixTraffic(s.mix, v) }
  const k = rpsOf(v) / (sumTraffic(s.traffic) || 1)
  const traffic = { ...s.traffic }
  ;(Object.keys(traffic) as TrafficType[]).forEach((t) => (traffic[t] = Math.round(traffic[t] * k * 100) / 100))
  return { ...s, traffic }
}

export function withMix(s: SimSettings, mix: MixId): SimSettings {
  if (mix === 'custom') return { ...s, mix, traffic: { ...DEFAULT_TRAFFIC, ...s.traffic } }
  return { ...s, mix, traffic: mixTraffic(mix, s.v) }
}

/** Requests per second the settings send in normal times. */
export const rpsNow = (s: SimSettings) => (s.mix === 'custom' ? Math.round(sumTraffic(s.traffic)) : rpsOf(s.v))
