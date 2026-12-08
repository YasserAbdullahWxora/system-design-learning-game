import type { GraphNode } from '@/core'

/* The Playground draws wide cards; use case layouts were made for the small tiles, so spread them sideways. */
const CARD_SX = 1.7
export const spread = (nodes: GraphNode[]) => nodes.map((n) => ({ ...n, x: Math.round((n.x ?? 0) * CARD_SX) }))
