import { useHashRoute } from './useHashRoute'
import { Playground } from '@/features/playground/Playground'
import { SharedView } from '@/features/playground/SharedView'
import { shareFromArg } from '@/core'
import { Build } from '@/features/build/Build'
import { Toasts } from '@/features/playground/Toasts'
import { AppHeader } from './AppHeader'
import { ErrorBoundary } from './ErrorBoundary'
import { useState, useEffect } from 'react'

/* Screens move here one at a time. Until a screen is ported, it shows a placeholder
   (the legacy game keeps serving it in production). */
const SCREENS: Record<string, (p: { arg?: string }) => React.JSX.Element> = {
  // a link with a board in it (#/playground/s1.…) opens it read-only
  playground: ({ arg }) => (shareFromArg(arg) ? <SharedView payload={shareFromArg(arg)!} /> : <Playground />),
  build: Build,
}

export default function App() {
  const { view, arg } = useHashRoute()
  const Screen = SCREENS[view]
  return (
    <main id="app" data-testid="app-root">
      <AppHeader view={view} />
      <ErrorBoundary key={view}>
        <TestCrash />
        {Screen ? <Screen arg={arg} /> : <NotPorted view={view} />}
      </ErrorBoundary>
      <Toasts />
    </main>
  )
}

function NotPorted({ view }: { view: string }) {
  return (
    <section className="not-ported">
      <h1>System Design Game · React</h1>
      <p>
        الشاشة <code>{view}</code> لسه ما اتنقلتش لـ React. افتح <a href="#/build">Build</a> أو <a href="#/playground">الـ Playground</a>.
      </p>
    </section>
  )
}

/** e2e only (dev server): `window.dispatchEvent(new Event('sd:test-crash'))` makes the screen throw, to see the error screen. */
function TestCrash() {
  const [boom, setBoom] = useState(false)
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const on = () => setBoom(true)
    window.addEventListener('sd:test-crash', on)
    return () => window.removeEventListener('sd:test-crash', on)
  }, [])
  if (boom) throw new Error('test crash')
  return null
}
