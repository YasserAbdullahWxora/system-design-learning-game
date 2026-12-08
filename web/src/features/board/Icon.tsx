import { iconHtml } from './legacyHelpers'

/** An icon from the legacy inline-SVG set. The wrapper takes no box (display: contents), so CSS sees the bare svg. */
export function Icon({ name, size = 18, className }: { name: string; size?: number; className?: string }) {
  return <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: iconHtml(name, size, className) }} />
}
