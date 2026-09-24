import { useEffect, useRef, useState, type PropsWithChildren, type ReactNode } from 'react'

export function MenuRoot({ label, children }: PropsWithChildren<{ label: string }>) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('mousedown', onDocClick)
    return () => window.removeEventListener('mousedown', onDocClick)
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        onMouseEnter={(e) => {
          const anyOpen = document.querySelector('[data-menu-open="true"]')
          if (anyOpen && anyOpen !== e.currentTarget.parentElement) setOpen(true)
        }}
        data-menu-open={open}
        className={`rounded px-2.5 py-1 text-sm ${open ? 'bg-[var(--color-surface-alt)]' : 'hover:bg-[var(--color-surface-alt)]'}`}
      >
        {label}
      </button>
      {open && (
        <div
          className="absolute left-0 top-full z-40 mt-0.5 min-w-[220px] rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] py-1 shadow-lg"
          onClick={() => setOpen(false)}
        >
          {children}
        </div>
      )}
    </div>
  )
}

export function MenuItem({
  onClick,
  disabled,
  shortcut,
  children,
  icon,
}: {
  onClick?: () => void
  disabled?: boolean
  shortcut?: string
  children: ReactNode
  icon?: ReactNode
}) {
  return (
    <button
      disabled={disabled}
      onClick={onClick}
      className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-[var(--color-text)] hover:bg-[var(--color-accent)]/10 disabled:opacity-40 disabled:hover:bg-transparent"
    >
      <span className="w-4 shrink-0">{icon}</span>
      <span className="flex-1">{children}</span>
      {shortcut && <span className="text-[10px] text-[var(--color-text-muted)]">{shortcut}</span>}
    </button>
  )
}

export function MenuSeparator() {
  return <div className="my-1 h-px bg-[var(--color-border)]" />
}

export function MenuCheckboxItem({ checked, onClick, children }: { checked: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm hover:bg-[var(--color-accent)]/10">
      <span className="w-4 shrink-0">{checked ? '✓' : ''}</span>
      <span className="flex-1">{children}</span>
    </button>
  )
}
