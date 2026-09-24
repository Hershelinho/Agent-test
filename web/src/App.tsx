import AppShell from '@/components/layout/AppShell'
import ErrorBoundary from '@/components/common/ErrorBoundary'
import ToastHost from '@/components/common/ToastHost'

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
      <ToastHost />
    </ErrorBoundary>
  )
}
