/* D11: cloud names, and that the choice is saved with a board without breaking an old one. */
import { describe, expect, it } from 'vitest'
import { CLOUD_NAMES, cloudName, parseCloud, builtinCatalog } from '@/core'
import { fromSaved, toSaved } from '@/features/playground/usePlaygroundStore'
import { DEFAULT_SIM } from '@/features/playground/traffic'

const comp = builtinCatalog()
const board = { nodes: [{ id: 'client', type: 'client', x: 0, y: 0 }, { id: 'n1', type: 'lb', x: 200, y: 0 }], edges: [{ from: 'client', to: 'n1' }] }

describe('cloudName', () => {
  it('names the Load Balancer ALB and the Queue SQS on AWS', () => {
    expect(cloudName('lb', 'aws', 'Load Balancer')).toBe('ALB')
    expect(cloudName('queue', 'aws', 'Queue')).toBe('SQS')
  })
  it('keeps the generic name on a generic board, for the user and for a custom component', () => {
    expect(cloudName('lb', 'generic', 'Load Balancer')).toBe('Load Balancer')
    expect(cloudName('lb', undefined, 'Load Balancer')).toBe('Load Balancer')
    expect(cloudName('client', 'gcp', 'المستخدم')).toBe('المستخدم')
    expect(cloudName('c-custom', 'azure', 'Mine')).toBe('Mine')
  })
  it('names every component of the catalog on every cloud except the user and the 3rd-party API', () => {
    for (const cloud of Object.keys(CLOUD_NAMES) as (keyof typeof CLOUD_NAMES)[])
      for (const t of Object.keys(comp)) if (t !== 'client' && t !== 'thirdparty') expect(CLOUD_NAMES[cloud][t], cloud + ':' + t).toBeTruthy()
  })
})

describe('saving the cloud', () => {
  it('parses anything unknown as generic', () => {
    expect(parseCloud('aws')).toBe('aws')
    expect(parseCloud('oracle')).toBe('generic')
    expect(parseCloud(undefined)).toBe('generic')
  })
  it('a board saved with a cloud opens with it', () => {
    const saved = toSaved({ ...board, cloud: 'gcp' }, DEFAULT_SIM, null)
    expect(saved.cloud).toBe('gcp')
    expect(fromSaved(saved as never, comp).design.cloud).toBe('gcp')
  })
  it('a generic board saves no cloud, so the save stays as it was; an old save opens generic', () => {
    expect('cloud' in toSaved(board, DEFAULT_SIM, null)).toBe(false)
    expect(fromSaved(toSaved(board, DEFAULT_SIM, null) as never, comp).design.cloud).toBeUndefined()
  })
})
