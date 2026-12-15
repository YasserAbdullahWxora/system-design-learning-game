/* T-082: WebSocket Gateway and Push Notification cards. Each behaves like an existing type, has a price and a name on every cloud. */
import { describe, expect, it } from 'vitest'
import { ADVANCED, ALL_COMP, CLOUD_NAMES, analyze, builtinCatalog, catOf, findSpofs, ruleFor, type Graph } from '@/core'
import { REAL, usdOf } from '@/features/playground/pricing'

const comp = builtinCatalog()
const g = (nodes: [string, string][], edges: [string, string][], traffic = { static: 0, read: 100, write: 20, upload: 0 }): Graph => ({
  nodes: nodes.map(([id, type]) => ({ id, type })), edges: edges.map(([from, to]) => ({ from, to })), traffic,
})

describe('T-082 catalog cards', () => {
  it('are in the Advanced block, as aliases of gateway / thirdparty', () => {
    expect(ADVANCED).toContain('wsgateway')
    expect(ADVANCED).toContain('push')
    expect(ALL_COMP.wsgateway.base).toBe('gateway')
    expect(ALL_COMP.push.base).toBe('thirdparty')
    expect(catOf('wsgateway', comp)?.id).toBe('network')
    expect(catOf('push', comp)?.id).toBe('compute')
  })
  it('have a price and a name on every cloud', () => {
    for (const t of ['wsgateway', 'push']) {
      expect(REAL[t].usd).toBeGreaterThan(0)
      expect(usdOf(t, comp)).toBeGreaterThan(0)
      for (const cloud of Object.keys(CLOUD_NAMES) as (keyof typeof CLOUD_NAMES)[]) expect(CLOUD_NAMES[cloud][t], cloud + t).toBeTruthy()
    }
  })
  it('WebSocket Gateway routes like a gateway', () => {
    const a = analyze(g([['client', 'client'], ['w', 'wsgateway'], ['a', 'app'], ['d', 'db']], [['client', 'w'], ['w', 'a'], ['a', 'd']]), null, comp)
    expect(a.load.a.read).toBeGreaterThan(0)
    expect(ruleFor('wsgateway', 'app', comp).kind).toBe('sync')
  })
  it('Push is an external call: slower than the app alone, and a SPOF when an app waits for it', () => {
    const base = g([['client', 'client'], ['a', 'app'], ['d', 'db']], [['client', 'a'], ['a', 'd']])
    const withPush = g([['client', 'client'], ['a', 'app'], ['d', 'db'], ['p', 'push']], [['client', 'a'], ['a', 'd'], ['a', 'p']])
    const withTp = g([['client', 'client'], ['a', 'app'], ['d', 'db'], ['p', 'thirdparty']], [['client', 'a'], ['a', 'd'], ['a', 'p']])
    const m1 = analyze(withPush, null, comp), m2 = analyze(withTp, null, comp), m0 = analyze(base, null, comp)
    expect(m1.latency).toBeGreaterThan(m0.latency)
    expect(m1.latency).toBeCloseTo(m2.latency, 6)
    expect(findSpofs(withPush, m1, comp)).toContain('p')
  })
})
