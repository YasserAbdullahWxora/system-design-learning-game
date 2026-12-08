/**
 * Build as a work simulation (React only; legacy keeps its level-based Build).
 * Routes: #/build = the sprint board · #/build/<ticket> = inside a ticket (ask → draw → hand it to Yehia).
 * Saved in sd2:build (see useBuildStore). Design reference: legacy/design-poc/build (the merged variant, Card nodes).
 */
import { useEffect } from 'react'
import { go } from '@/app/useHashRoute'
import { registry } from '@/features/board/registry'
import { SEARCH_COMP, taskById } from '@/core'
import { SprintBoard } from './SprintBoard'
import { TaskShell } from './TaskShell'
import { useBuildStore } from './useBuildStore'
import './build.css'

// the Search ticket brings a new component; it only exists on the Build boards
if (!registry.comp.search) registry.comp.search = { ...SEARCH_COMP }

export function Build({ arg }: { arg?: string }) {
  const store = useBuildStore()
  const t = taskById(arg)
  const open = t && store.status(t) !== 'backlog' ? t : undefined
  const work = open && store.save.work[open.id]
  const { open: ensure } = store

  useEffect(() => {
    document.body.classList.add('pg-app')
    return () => document.body.classList.remove('pg-app')
  }, [])
  // a ticket that is locked or unknown sends you back to the board
  useEffect(() => {
    if (arg && !open) go('build')
    else if (open) ensure(open.id)
  }, [arg, open, ensure])

  if (open && work)
    return <TaskShell key={open.id} task={open} work={work} store={store} onBack={() => go('build')} onOpen={(tid) => go('build/' + tid)} />
  return <SprintBoard store={store} onOpen={(tid) => go('build/' + tid)} />
}
