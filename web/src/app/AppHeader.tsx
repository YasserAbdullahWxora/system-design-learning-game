/* A thin header to switch between the screens that are ported to React. Screens sit under it (see header.css). */
import './header.css'

const LINKS: [string, string][] = [
  ['build', 'ابني'],
  ['playground', 'ساحة التجارب'],
]

export function AppHeader({ view }: { view: string }) {
  return (
    <header className="app-hdr" data-testid="app-header">
      <a className="brand" href="#/build">System Design</a>
      <nav>
        {LINKS.map(([v, label]) => (
          <a key={v} href={'#/' + v} className={view === v ? 'on' : ''} aria-current={view === v ? 'page' : undefined} data-testid={'nav-' + v}>
            {label}
          </a>
        ))}
      </nav>
    </header>
  )
}
