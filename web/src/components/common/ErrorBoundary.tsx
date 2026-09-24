import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'

interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
}

/**
 * Top-level crash guard (§32): if rendering throws (e.g. an unexpected PDF
 * structure our viewer doesn't handle), show an understandable message
 * instead of a blank white screen, and let the user reload rather than
 * lose the whole session silently.
 */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled UI error', error, info)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex h-screen w-screen flex-col items-center justify-center gap-3 bg-[var(--color-app-bg)] p-8 text-center text-[var(--color-text)]">
          <AlertTriangle size={40} className="text-amber-500" />
          <h1 className="text-lg font-semibold">Etwas ist schiefgelaufen</h1>
          <p className="max-w-md text-sm text-[var(--color-text-muted)]">
            Diese Ansicht konnte nicht dargestellt werden. Das Dokument ist möglicherweise beschädigt oder verwendet
            eine nicht unterstützte PDF-Struktur.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="rounded bg-[var(--color-accent)] px-4 py-2 text-sm text-[var(--color-accent-contrast)]"
          >
            Anwendung neu laden
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
