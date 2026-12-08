/* Playground prices and number formats, ported from legacy/js/playground.js (REAL, usdOf, fmt, money). */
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
