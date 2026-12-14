/*
 * A shared board (D3): opened from a link (#/playground/s1.…), read-only. The board is drawn but not editable; one
 * button, «اعمل نسخة عندي», forks it into the student's own boards (with its «تقدير» numbers) and opens it in the
 * Playground. A link that is broken or too big says so, with a way back. core/share.ts does the decoding.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { Board } from '@/features/board/Board'
import type { BoardApi } from '@/features/board/types'
import { decodeShare, uniqueName, type SharedBoard } from '@/core'
import { registry } from '@/features/board/registry'
import { go } from '@/app/useHashRoute'
import { fromSaved, openPlaygroundBoards } from './usePlaygroundStore'
import { toast } from './toast'

export function SharedView({ payload }: { payload: string }) {
  // the decoded board of one payload; reading is over when the result is for the payload on screen
  const [result, setResult] = useState<{ payload: string; shared: SharedBoard | null } | null>(null)
  const shared = result?.payload === payload ? result.shared : undefined // undefined = still reading
  const board = useRef<BoardApi | null>(null)

  useEffect(() => {
    let live = true
    void decodeShare(payload).then((s) => live && setResult({ payload, shared: s }))
    return () => {
      live = false
    }
  }, [payload])

  const design = shared ? fromSaved(shared.data as never, registry.comp).design : null
  const onReady = useCallback(
    (b: BoardApi | null) => {
      board.current = b
      if (b && design) {
        b.fitPad = { top: 90, left: 40, right: 40, bottom: 40 }
        b.setGraph(design)
        requestAnimationFrame(() => b.fit())
      }
    },
    [design],
  )

  const fork = () => {
    const boards = openPlaygroundBoards(registry.comp)
    const name = uniqueName(shared!.name, boards.list().map((b) => b.name))
    boards.create(shared!.data, name)
    toast('اتعملت نسخة عندك: ' + name + '. تقدر تعدّل فيها.', 'good')
    go('playground')
  }

  if (shared === undefined) return <div className="pg-shared-msg" data-testid="pg-shared-loading">بنفتح البورد…</div>
  if (!shared || !design)
    return (
      <div className="pg-shared-msg" data-testid="pg-shared-bad">
        <b>اللينك ده مش شغال</b>
        <span>ممكن يكون اتقطع وهو بيتبعت، أو أكبر من اللازم. اطلب من صاحبه يبعته تاني.</span>
        <button className="pbtn" onClick={() => go('playground')}>افتح الـ Playground بتاعك</button>
      </div>
    )
  return (
    <div className="pg-shell pg-shared" style={{ top: 0 }} data-testid="pg-shared">
      <Board key={payload} className="pg-canvas" testId="pg-board" mode="edit" tools="full" readOnly wheelPan cards tips={false} onReady={onReady} />
      <div className="pg-shared-bar fl" data-testid="pg-shared-bar">
        <div>
          <b data-testid="pg-shared-name">{shared.name}</b>
          <small>للقراية بس. اعمل نسخة علشان تعدّل وتجرّب.</small>
        </div>
        <button className="pbtn accent big" data-testid="pg-shared-fork" onClick={fork}>اعمل نسخة عندي</button>
      </div>
    </div>
  )
}
