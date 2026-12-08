import { useHashRoute } from './useHashRoute'
import { Playground } from '@/features/playground/Playground'
import { Toasts } from '@/features/playground/Toasts'

/* Screens move here one at a time. Until a screen is ported, it shows a placeholder
   (the legacy game keeps serving it in production). */
const SCREENS: Record<string, () => React.JSX.Element> = {
  playground: Playground,
}

export default function App() {
  const { view } = useHashRoute()
  const Screen = SCREENS[view]
  return (
    <main id="app" data-testid="app-root">
      {Screen ? <Screen /> : <NotPorted view={view} />}
      <Toasts />
    </main>
  )
}

function NotPorted({ view }: { view: string }) {
  return (
    <section className="not-ported">
      <h1>System Design Game · React</h1>
      <p>
        الشاشة <code>{view}</code> لسه ما اتنقلتش لـ React. افتح <a href="#/playground">الـ Playground</a>.
      </p>
    </section>
  )
}
