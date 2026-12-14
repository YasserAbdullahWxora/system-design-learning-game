import { Component, type ErrorInfo, type ReactNode } from 'react'
import { startFreshBoard } from './recovery'

interface State {
  error: Error | null
  /** how many times «جرّب تاني» was pressed: after one failed retry we also offer a fresh board */
  retries: number
  fresh: string | null
}

/**
 * D8: a render crash shows this instead of a white page. Nothing here writes to storage on its own, and the
 * crashed screen is unmounted so it cannot save over the board: the board is exactly what was last saved.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null, retries: 0, fresh: null }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UI crashed:', error, info.componentStack)
  }

  private fresh = () => {
    let storage: Storage | null = null
    try {
      storage = localStorage
    } catch {
      /* no storage */
    }
    const name = startFreshBoard(storage)
    if (name) location.reload()
    else this.setState({ fresh: '' })
  }

  render() {
    const { error, retries, fresh } = this.state
    if (!error) return this.props.children
    return (
      <section className="crash" role="alert" data-testid="crash-screen">
        <h1>حصلت مشكلة في الشاشة</h1>
        <p>
          <strong>شغلك سليم.</strong> كل تعديل كان بيتحفظ على الجهاز، والمشكلة اتعرضت في الشاشة بس.
        </p>
        <p className="crash-detail" data-testid="crash-detail">{error.message || String(error)}</p>
        <div className="crash-actions">
          <button type="button" data-testid="crash-retry" onClick={() => this.setState({ error: null, retries: retries + 1 })}>
            جرّب تاني
          </button>
          <button type="button" data-testid="crash-reload" onClick={() => location.reload()}>
            حمّل الصفحة من الأول
          </button>
          {retries > 0 && (
            <button type="button" data-testid="crash-fresh" onClick={this.fresh}>
              افتح بورد فاضية (البورد الحالية تفضل في قايمة البوردات)
            </button>
          )}
        </div>
        {fresh === '' && <p>مش قادرين نفتح بورد جديدة: التخزين في المتصفح مش شغال.</p>}
      </section>
    )
  }
}
