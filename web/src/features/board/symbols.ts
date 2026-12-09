/* Diagram symbols for the component hover card (from the Build POC). */
import { registry } from './registry'

/** One outline per built-in type, as drawn in system-design diagrams (viewBox 140×84; .w = white layer, .l = line only). */
const SHAPE: Record<string, string> = {
  client: '<rect x="6" y="3" width="128" height="62" rx="8"/><path class="l" d="M60 65v11M80 65v11M46 80h48"/>',
  cdn: '<path d="M32 78a22 22 0 0 1-5-43a28 28 0 0 1 52-16a24 24 0 0 1 41 17a21 21 0 0 1 1 42z"/>',
  lb: '<path d="M24 4h92l20 38l-20 38h-92l-20-38z"/>',
  app: '<rect class="w" x="10" y="2" width="126" height="70" rx="10"/><rect x="4" y="10" width="126" height="70" rx="10"/>',
  cache: '<rect x="10" y="10" width="120" height="64" rx="6"/><path class="l" d="M30 2v8M50 2v8M70 2v8M90 2v8M110 2v8M30 74v8M50 74v8M70 74v8M90 74v8M110 74v8"/>',
  db: '<path d="M6 16v52a64 12 0 0 0 128 0v-52"/><ellipse cx="70" cy="16" rx="64" ry="12"/>',
  replica: '<path class="w" d="M14 10v50a60 10 0 0 0 120 0v-50"/><path d="M6 20v50a60 10 0 0 0 120 0v-50"/><ellipse cx="66" cy="20" rx="60" ry="10"/>',
  storage: '<path d="M6 10h128l-12 70h-104z"/><ellipse cx="70" cy="10" rx="64" ry="7"/>',
  queue: '<path d="M4 14h110l22 28l-22 28h-110z"/><path class="l" d="M92 14v56M102 14v56"/>',
  worker: '<path d="M28 4h84l24 24v28l-24 24h-84l-24-24v-28z"/>',
  // the Advanced block (R3)
  gateway: '<path d="M4 30l66-26l66 26v50h-132z"/><path class="l" d="M54 80v-28h32v28"/>',
  frontend: '<rect x="4" y="4" width="132" height="76" rx="6"/><path class="l" d="M4 22h132"/>',
  search: '<path d="M6 16v52a64 12 0 0 0 128 0v-52"/><ellipse cx="70" cy="16" rx="64" ry="12"/><path class="l" d="M58 46a12 12 0 1 0 0.1 0M67 55l12 12"/>',
  topic: '<path d="M4 14h96l20 28l-20 28h-96z"/><path class="l" d="M120 42l16-22M120 42h16M120 42l16 22"/>',
  cron: '<circle cx="70" cy="42" r="38"/><path class="l" d="M70 18v24l16 10"/>',
  thirdparty: '<path d="M32 78a22 22 0 0 1-5-43a28 28 0 0 1 52-16a24 24 0 0 1 41 17a21 21 0 0 1 1 42z" stroke-dasharray="14 8"/>',
}

/** The diagram outline of a component type; a custom component is drawn like its base. */
export function shapeOf(type: string): string {
  return SHAPE[type] || SHAPE[registry.comp[type]?.base || ''] || SHAPE.app
}
