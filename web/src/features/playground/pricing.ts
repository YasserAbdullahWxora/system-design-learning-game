/* Playground prices and number formats, ported from legacy/js/playground.js (REAL, usdOf, fmt, money). */
import { fmtBytes, instancesOf, type ComponentCatalog, type Estimate } from '@/core'

/** Rough real-world monthly prices (USD) for the equivalent cloud piece. Illustrative, not a quote. */
export const REAL: Record<string, { usd: number; what: string }> = {
  app: { usd: 70, what: 'VM متوسطة (زي EC2 t3.large / GCE e2-standard-2)' },
  lb: { usd: 22, what: 'Load Balancer مُدار (ALB / Cloud LB) + استهلاك بسيط' },
  cdn: { usd: 30, what: 'CDN (CloudFront / Cloud CDN) لحجم متوسط' },
  cache: { usd: 50, what: 'Redis مُدار (ElastiCache / Memorystore) حجم صغير' },
  db: { usd: 130, what: 'Database مُدارة (RDS / Cloud SQL) حجم صغير' },
  replica: { usd: 130, what: 'Read Replica بنفس حجم الـ DB' },
  queue: { usd: 5, what: 'Queue مُدارة (SQS / Pub/Sub): بتتحاسب بالاستهلاك' },
  worker: { usd: 35, what: 'VM صغيرة أو container للـ Worker' },
  storage: { usd: 25, what: 'Object Storage (S3 / GCS) + طلبات ونقل' },
  // the Advanced block (R3)
  gateway: { usd: 15, what: 'API Gateway مُدار (AWS API Gateway / Apigee) بالاستهلاك' },
  frontend: { usd: 20, what: 'استضافة الـ frontend (Vercel / Cloud Run)' },
  search: { usd: 90, what: 'Search مُدار (OpenSearch / Elastic Cloud) حجم صغير' },
  topic: { usd: 5, what: 'Pub/Sub مُدار (SNS / Pub/Sub): بيتحاسب بالاستهلاك' },
  cron: { usd: 1, what: 'Scheduler مُدار (EventBridge Scheduler / Cloud Scheduler)' },
  wsgateway: { usd: 40, what: 'WebSocket Gateway مُدار (API Gateway WebSocket / Azure Web PubSub) بعدد الـ connections والرسايل' },
  push: { usd: 25, what: 'Push مُدار (SNS / FCM / Notification Hubs) بعدد الإشعارات' },
  thirdparty: { usd: 50, what: 'اشتراك أو رسوم استخدام الخدمة (Stripe، Twilio…)' },
}

/** Monthly USD of one piece; a custom component scales its base's price by its game cost. */
export function usdOf(type: string, comp: ComponentCatalog): number {
  const c = comp[type]
  if (!c) return 0
  if (REAL[type]) return REAL[type].usd
  const b = c.base && REAL[c.base]
  if (!b || !c.base) return 0
  const bc = comp[c.base].cost || 1
  return Math.round(b.usd * (c.cost / bc))
}

/** 1500 → "1.5K", 12000 → "12K" */
export const fmt = (n: number) => (n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '') + 'K' : String(n))

/** 3 → "$3.00", 42 → "$42", 1234 → "$1,234" */
export const money = (n: number) => '$' + (n >= 100 ? Math.round(n).toLocaleString('en-US') : n.toFixed(n >= 10 ? 0 : 2))

export const DOMAIN_USD_YEAR = 12

/** Monthly bill of a design: one row per component type (count, type, USD) plus the domain. */
export function monthly(G: { nodes: { type: string; instances?: number }[] }, comp: ComponentCatalog) {
  const counts: Record<string, number> = {}
  G.nodes.filter((n) => n.type !== 'client' && comp[n.type]).forEach((n) => (counts[n.type] = (counts[n.type] || 0) + instancesOf(n)))
  let total = DOMAIN_USD_YEAR / 12
  const rows = Object.keys(counts).map((t) => {
    const c = counts[t] * usdOf(t, comp)
    total += c
    return [counts[t], t, c] as const
  })
  return { rows, total }
}

/*
 * A4: the monthly bill of an Estimate = how many of each component it needs × its price, then the data on top.
 * It is tiered, so doubling the traffic can cost more than double: a Database that holds more data (or a Cache that
 * holds more of it) is a bigger machine, and a bigger machine costs more than a small one. Egress and Object Storage
 * go the other way (bulk discounts). Prices are the same illustrative ones as REAL, not a quote.
 */

/** A bigger machine for a bigger data set: the price of the small one × `mult`, up to `upTo` bytes. */
export interface SizeTier { upTo: number; mult: number; label: string }
const GB = 1e9
const TB = 1e12
export const DB_TIERS: SizeTier[] = [
  { upTo: 500 * GB, mult: 1, label: 'small' },
  { upTo: 1 * TB, mult: 3, label: 'medium' },
  { upTo: 2 * TB, mult: 6, label: 'large' },
  { upTo: Infinity, mult: 12, label: 'xlarge' },
]
export const CACHE_TIERS: SizeTier[] = [
  { upTo: 6 * GB, mult: 1, label: 'small' },
  { upTo: 26 * GB, mult: 4, label: 'medium' },
  { upTo: Infinity, mult: 16, label: 'large' },
]
export const tierOf = (tiers: SizeTier[], bytes: number) => tiers.find((t) => bytes <= t.upTo) || tiers[tiers.length - 1]

/** Object Storage, USD per GB-month. */
export const STORAGE_USD_GB = 0.023
/** Data out to users, USD per GB, progressive: the first 10 TB, the next 40 TB, then the rest. */
export const EGRESS_TIERS: { upTo: number; usd: number }[] = [
  { upTo: 10_000, usd: 0.09 },
  { upTo: 50_000, usd: 0.085 },
  { upTo: Infinity, usd: 0.07 },
]
export const egressUsd = (gb: number) => {
  let left = gb, from = 0, usd = 0
  for (const t of EGRESS_TIERS) {
    const part = Math.max(0, Math.min(left, t.upTo - from))
    usd += part * t.usd
    left -= part
    from = t.upTo
  }
  return usd
}

export interface CostRow {
  /** component type, or 'storage' / 'egress' for the data lines */
  type: string
  count: number
  /** USD a month for one (the tier already applied), or the line's total for the data lines */
  unit: number
  total: number
  /** the working, left to right: count × price (tier) = total */
  calc: string
}
export interface Cost {
  rows: CostRow[]
  total: number
  /** domain, a month */
  domain: number
  /** the total, as a sum of the lines */
  math: string
}

const usd = (n: number) => money(n)

/** The monthly bill of what the estimate says the design needs (counts at the peak, data after the first year). */
export function estimateCost(e: Estimate, comp: ComponentCatalog): Cost {
  const rows: CostRow[] = []
  // what one Database / Cache has to hold: a Database one copy of a year of records, a Cache the hot 20%
  const dbBytes = e.storage.dbPerDay * Math.min(365, 365 * e.input.years)
  const dbTier = tierOf(DB_TIERS, dbBytes)
  const cacheTier = tierOf(CACHE_TIERS, e.cacheBytes)
  for (const r of e.sizing) {
    if (r.need <= 0) continue
    const base = usdOf(r.type, comp)
    const tier = r.type === 'db' || r.type === 'replica' ? dbTier : r.type === 'cache' ? cacheTier : null
    const unit = base * (tier?.mult ?? 1)
    const total = r.need * unit
    rows.push({
      type: r.type, count: r.need, unit, total,
      calc: r.need + ' × ' + usd(base) + (tier && tier.mult !== 1 ? ' × ' + tier.mult + ' (' + tier.label + ')' : '') + ' = ' + usd(total),
    })
  }
  const fileGB = (e.storage.filesPerDay * Math.min(365, 365 * e.input.years)) / GB
  if (fileGB > 0) {
    const t = fileGB * STORAGE_USD_GB
    rows.push({ type: 'storage', count: 1, unit: t, total: t, calc: fmtBytes(fileGB * GB) + ' × $' + STORAGE_USD_GB + '/GB = ' + usd(t) })
  }
  const outGB = ((e.perDay.read * e.input.readKB + e.perDay.static * e.input.staticKB) * 1000 * 30) / GB
  if (outGB > 0) {
    const t = egressUsd(outGB)
    rows.push({ type: 'egress', count: 1, unit: t, total: t, calc: fmtBytes(outGB * GB) + '/month out × ~$' + (t / outGB).toFixed(3) + '/GB = ' + usd(t) })
  }
  const domain = DOMAIN_USD_YEAR / 12
  const total = rows.reduce((s, r) => s + r.total, 0) + domain
  return { rows, total, domain, math: rows.map((r) => usd(r.total)).join(' + ') + ' + ' + usd(domain) + ' domain = ' + usd(total) }
}
