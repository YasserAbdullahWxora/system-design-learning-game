/* Playground prices and number formats, ported from legacy/js/playground.js (REAL, usdOf, fmt, money). */
import { instancesOf } from '@/core'
import type { ComponentCatalog } from '@/core'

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
