import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Maximize2, StretchHorizontal, RotateCw } from 'lucide-react'
import { useUiStore } from '@/state/uiStore'
import { useDocumentsStore } from '@/state/documentsStore'

export default function StatusBar() {
  const doc = useDocumentsStore((s) => s.documents.find((d) => d.id === s.activeDocumentId))
  const currentPage = useUiStore((s) => s.currentPage)
  const goToPage = useUiStore((s) => s.goToPage)
  const lastEffectiveScale = useUiStore((s) => s.lastEffectiveScale)
  const zoomIn = useUiStore((s) => s.zoomIn)
  const zoomOut = useUiStore((s) => s.zoomOut)
  const setZoomMode = useUiStore((s) => s.setZoomMode)
  const rotateViewCW = useUiStore((s) => s.rotateViewCW)

  if (!doc) {
    return <div className="flex h-7 shrink-0 items-center border-t border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs text-[var(--color-text-muted)]">Bereit.</div>
  }

  return (
    <div className="flex h-7 shrink-0 items-center justify-between border-t border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs text-[var(--color-text-muted)]">
      <div className="flex items-center gap-1">
        <button disabled={currentPage <= 1} onClick={() => goToPage(currentPage - 1)} className="rounded p-0.5 hover:bg-[var(--color-surface-alt)] disabled:opacity-30">
          <ChevronLeft size={14} />
        </button>
        <input
          type="number"
          value={currentPage}
          min={1}
          max={doc.numPages}
          onChange={(e) => goToPage(Number(e.target.value))}
          className="w-10 rounded border border-[var(--color-border)] bg-transparent px-1 text-center"
        />
        <span>/ {doc.numPages}</span>
        <button disabled={currentPage >= doc.numPages} onClick={() => goToPage(currentPage + 1)} className="rounded p-0.5 hover:bg-[var(--color-surface-alt)] disabled:opacity-30">
          <ChevronRight size={14} />
        </button>
      </div>

      <div className="flex items-center gap-1">
        <button onClick={zoomOut} className="rounded p-0.5 hover:bg-[var(--color-surface-alt)]">
          <ZoomOut size={14} />
        </button>
        <span className="w-12 text-center">{Math.round(lastEffectiveScale * 100)}%</span>
        <button onClick={zoomIn} className="rounded p-0.5 hover:bg-[var(--color-surface-alt)]">
          <ZoomIn size={14} />
        </button>
        <button onClick={() => setZoomMode('fit-width')} title="An Breite anpassen" className="rounded p-0.5 hover:bg-[var(--color-surface-alt)]">
          <StretchHorizontal size={14} />
        </button>
        <button onClick={() => setZoomMode('fit-page')} title="Ganze Seite" className="rounded p-0.5 hover:bg-[var(--color-surface-alt)]">
          <Maximize2 size={14} />
        </button>
        <button onClick={rotateViewCW} title="Ansicht drehen" className="rounded p-0.5 hover:bg-[var(--color-surface-alt)]">
          <RotateCw size={14} />
        </button>
      </div>
    </div>
  )
}
