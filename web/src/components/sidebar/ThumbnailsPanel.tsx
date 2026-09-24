import { useEffect, useRef, useState } from 'react'
import { useDocumentsStore } from '@/state/documentsStore'
import { useUiStore } from '@/state/uiStore'
import { proxyRegistry } from '@/pdf/proxyRegistry'
import { reorderPages } from '@/pdf/pageOps'

function Thumbnail({
  documentId,
  pageIndex,
  active,
  rotationDeg,
  onDragStart,
  onDrop,
}: {
  documentId: string
  pageIndex: number
  active: boolean
  rotationDeg: number
  onDragStart: (index: number) => void
  onDrop: (index: number) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  const goToPage = useUiStore((s) => s.goToPage)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) setVisible(true)
      },
      { root: el.closest('.scrollbar-thin'), rootMargin: '200px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (!visible) return
    let cancelled = false
    async function render() {
      const proxy = proxyRegistry.get(documentId)
      if (!proxy) return
      const page = await proxy.getPage(pageIndex + 1)
      const viewport = page.getViewport({ scale: 0.2, rotation: (page.rotate + rotationDeg) % 360 })
      const canvas = canvasRef.current
      if (!canvas || cancelled) return
      canvas.width = viewport.width
      canvas.height = viewport.height
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      await page.render({ canvasContext: ctx, viewport }).promise
    }
    render().catch(() => {})
    return () => {
      cancelled = true
    }
  }, [visible, documentId, pageIndex, rotationDeg])

  return (
    <div
      ref={containerRef}
      draggable
      onDragStart={() => onDragStart(pageIndex)}
      onDragOver={(e) => e.preventDefault()}
      onDrop={() => onDrop(pageIndex)}
      onClick={() => goToPage(pageIndex + 1)}
      className={`group flex cursor-pointer flex-col items-center gap-1 rounded-md p-2 ${
        active ? 'bg-[var(--color-accent)]/10 ring-1 ring-[var(--color-accent)]' : 'hover:bg-[var(--color-surface-alt)]'
      }`}
    >
      <div className="flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded bg-white shadow-sm">
        <canvas ref={canvasRef} className="max-h-full max-w-full" />
      </div>
      <span className="text-[11px] text-[var(--color-text-muted)]">{pageIndex + 1}</span>
    </div>
  )
}

export default function ThumbnailsPanel() {
  const doc = useDocumentsStore((s) => s.documents.find((d) => d.id === s.activeDocumentId))
  const currentPage = useUiStore((s) => s.currentPage)
  const dragIndexRef = useRef<number | null>(null)

  if (!doc) {
    return <div className="p-4 text-xs text-[var(--color-text-muted)]">Kein Dokument geöffnet.</div>
  }

  return (
    <div className="grid grid-cols-2 gap-2 overflow-y-auto p-2">
      {doc.pages.map((p) => (
        <Thumbnail
          key={p.index}
          documentId={doc.id}
          pageIndex={p.index - 1}
          rotationDeg={0}
          active={currentPage === p.index}
          onDragStart={(i) => (dragIndexRef.current = i)}
          onDrop={(dropIndex) => {
            const from = dragIndexRef.current
            dragIndexRef.current = null
            if (from == null || from === dropIndex) return
            reorderPages(doc.id, from, dropIndex)
          }}
        />
      ))}
    </div>
  )
}
