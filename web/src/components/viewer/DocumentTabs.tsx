import { X, FileText } from 'lucide-react'
import { useDocumentsStore } from '@/state/documentsStore'

export default function DocumentTabs() {
  const documents = useDocumentsStore((s) => s.documents)
  const activeId = useDocumentsStore((s) => s.activeDocumentId)
  const setActive = useDocumentsStore((s) => s.setActiveDocument)
  const close = useDocumentsStore((s) => s.closeDocument)

  if (documents.length === 0) return null

  return (
    <div className="scrollbar-thin flex h-9 shrink-0 items-stretch overflow-x-auto border-b border-[var(--color-border)] bg-[var(--color-surface)]">
      {documents.map((doc) => {
        const active = doc.id === activeId
        return (
          <button
            key={doc.id}
            onClick={() => setActive(doc.id)}
            className={`group flex min-w-[140px] max-w-[220px] items-center gap-2 border-r border-[var(--color-border)] px-3 text-sm ${
              active
                ? 'bg-[var(--color-app-bg)] text-[var(--color-text)]'
                : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-alt)]'
            }`}
            title={doc.fileName}
          >
            <FileText size={14} className="shrink-0" />
            <span className="truncate">{doc.fileName}</span>
            {doc.isDirty && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-accent)]" />}
            <span
              role="button"
              tabIndex={-1}
              onClick={(e) => {
                e.stopPropagation()
                if (doc.isDirty && !confirm(`"${doc.fileName}" hat ungespeicherte Änderungen. Wirklich schließen?`)) return
                close(doc.id)
              }}
              className="ml-auto shrink-0 rounded p-0.5 opacity-0 hover:bg-black/10 group-hover:opacity-100"
            >
              <X size={13} />
            </span>
          </button>
        )
      })}
    </div>
  )
}
