/* Small shared pieces of the Build screen: Yehia's art, stars, safe HTML for Yehia's lines. */
import type { Pose } from '@/core'

import { asset } from './sfx'

/** Yehia, full figure, in one of his poses. */
export function Yehia({ pose, h, className }: { pose: Pose; h: number; className?: string }) {
  return <img className={'bx-yh' + (className ? ' ' + className : '')} src={asset('yehia/' + pose + '.png')} style={{ height: h }} alt="يحيى" draggable={false} />
}
/** Yehia's round face (avatars). */
export function Face({ sm }: { sm?: boolean }) {
  return <span className={'bx-face' + (sm ? ' sm' : '')} style={{ backgroundImage: `url(${asset('yehia/face_happy.png')})` }} />
}
export function Stars({ n, of = 3 }: { n: number; of?: number }) {
  return (
    <span className="bx-stars" aria-label={n + ' من ' + of}>
      {Array.from({ length: of }, (_, i) => <i key={i} className={i < n ? '' : 'off'} />)}
    </span>
  )
}
/** Yehia's lines and the requirement notes are our own copy with a little <b> markup. */
export const Html = ({ text, as: Tag = 'span', className }: { text: string; as?: 'span' | 'div'; className?: string }) => (
  <Tag className={className} dangerouslySetInnerHTML={{ __html: text }} />
)
