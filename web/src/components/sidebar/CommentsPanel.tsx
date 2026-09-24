import { MessageSquare, Trash2 } from 'lucide-react'
import { useAnnotationsStore, EMPTY_ANNOTATIONS } from '@/state/annotationsStore'
import { useDocumentsStore } from '@/state/documentsStore'
import { useUiStore } from '@/state/uiStore'
import { runRemoveAnnotation } from '@/annotations/commands'
import type { NoteAnnotation } from '@/types/annotation'

export default function CommentsPanel() {
  const doc = useDocumentsStore((s) => s.documents.find((d) => d.id === s.activeDocumentId))
  const annotations = useAnnotationsStore((s) => (doc ? s.byDocument[doc.id] ?? EMPTY_ANNOTATIONS : EMPTY_ANNOTATIONS))
  const setSelected = useAnnotationsStore((s) => s.setSelected)
  const goToPage = useUiStore((s) => s.goToPage)

  if (!doc) return <div className="p-4 text-xs text-[var(--color-text-muted)]">Kein Dokument geöffnet.</div>

  const commentable = annotations.filter(
    (a): a is NoteAnnotation => a.type === 'note',
  )
  const markups = annotations.filter((a) => a.type === 'highlight' || a.type === 'underline' || a.type === 'strikethrough')

  return (
    <div className="scrollbar-thin flex h-full flex-col overflow-y-auto p-2">
      <span className="mb-1 px-1 text-xs font-medium text-[var(--color-text-muted)]">Kommentare ({commentable.length})</span>
      {commentable.length === 0 && <div className="px-1 pb-3 text-xs text-[var(--color-text-muted)]">Keine Notizen vorhanden.</div>}
      {commentable.map((a) => (
        <div key={a.id} className="mb-1 rounded border border-[var(--color-border)] p-2 text-xs">
          <div className="mb-1 flex items-center justify-between">
            <button
              className="flex items-center gap-1 font-medium"
              onClick={() => {
                setSelected(a.id)
                goToPage(a.pageIndex + 1)
              }}
            >
              <MessageSquare size={12} /> Seite {a.pageIndex + 1}
            </button>
            <button onClick={() => runRemoveAnnotation(doc.id, a)} className="rounded p-0.5 hover:bg-black/10">
              <Trash2 size={12} />
            </button>
          </div>
          <p className="whitespace-pre-wrap text-[var(--color-text-muted)]">{a.text || <em>Leer</em>}</p>
        </div>
      ))}

      <span className="mb-1 mt-3 px-1 text-xs font-medium text-[var(--color-text-muted)]">Markierungen ({markups.length})</span>
      {markups.map((a) => (
        <button
          key={a.id}
          onClick={() => {
            setSelected(a.id)
            goToPage(a.pageIndex + 1)
          }}
          className="mb-1 flex items-center gap-2 rounded border border-[var(--color-border)] p-2 text-left text-xs"
        >
          <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: a.color }} />
          Seite {a.pageIndex + 1} &middot; {a.type}
        </button>
      ))}
    </div>
  )
}
