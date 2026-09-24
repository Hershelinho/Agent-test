import { useEffect, useMemo, useRef, useState } from 'react'
import { useDocumentsStore } from '@/state/documentsStore'
import { useUiStore } from '@/state/uiStore'
import { proxyRegistry } from '@/pdf/proxyRegistry'
import PageView from './PageView'
import { useSearch } from '@/pdf/useSearch'

const PAGE_GAP = 12

export default function PdfViewer() {
  const doc = useDocumentsStore((s) => s.documents.find((d) => d.id === s.activeDocumentId))
  const zoom = useUiStore((s) => s.zoom)
  const zoomMode = useUiStore((s) => s.zoomMode)
  const setLastEffectiveScale = useUiStore((s) => s.setLastEffectiveScale)
  const viewRotation = useUiStore((s) => s.viewRotation)
  const setCurrentPage = useUiStore((s) => s.setCurrentPage)
  const goToPageToken = useUiStore((s) => s.goToPageToken)
  const currentPageTarget = useUiStore((s) => s.currentPage)
  const containerRef = useRef<HTMLDivElement>(null)
  const [containerWidth, setContainerWidth] = useState(800)
  const [scrollTop, setScrollTop] = useState(0)
  const [viewportHeight, setViewportHeight] = useState(800)
  const { matches, activeMatchIndex } = useSearch(doc?.id)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      setContainerWidth(el.clientWidth)
      setViewportHeight(el.clientHeight)
    })
    ro.observe(el)
    setContainerWidth(el.clientWidth)
    setViewportHeight(el.clientHeight)
    return () => ro.disconnect()
  }, [doc?.id])

  const proxy = doc ? proxyRegistry.get(doc.id) : undefined

  const effectiveScale = useMemo(() => {
    if (!doc || doc.pages.length === 0) return zoom
    const firstPage = doc.pages[0]
    const rotated = (firstPage.rotationDeg + viewRotation) % 180 !== 0
    const w = rotated ? firstPage.size.heightPt : firstPage.size.widthPt
    if (zoomMode === 'fit-width') return Math.max(0.1, (containerWidth - 32) / w)
    if (zoomMode === 'fit-page') {
      const h = rotated ? firstPage.size.widthPt : firstPage.size.heightPt
      return Math.max(0.1, Math.min((containerWidth - 32) / w, (viewportHeight - 32) / h))
    }
    return zoom
  }, [doc, zoom, zoomMode, containerWidth, viewportHeight, viewRotation])

  const pageLayout = useMemo(() => {
    if (!doc) return []
    let top = PAGE_GAP
    return doc.pages.map((p) => {
      const rotated = (p.rotationDeg + viewRotation) % 180 !== 0
      const h = (rotated ? p.size.widthPt : p.size.heightPt) * effectiveScale
      const entry = { index: p.index - 1, top, height: h }
      top += h + PAGE_GAP
      return entry
    })
  }, [doc, effectiveScale, viewRotation])

  const totalHeight = pageLayout.length > 0 ? pageLayout[pageLayout.length - 1].top + pageLayout[pageLayout.length - 1].height + PAGE_GAP : 0

  useEffect(() => {
    if (pageLayout.length === 0) return
    const mid = scrollTop + viewportHeight / 2
    const found = pageLayout.find((p) => mid >= p.top && mid < p.top + p.height)
    if (found) setCurrentPage(found.index + 1)
  }, [scrollTop, viewportHeight, pageLayout])

  useEffect(() => {
    if (!doc || goToPageToken === 0) return
    const entry = pageLayout[currentPageTarget - 1]
    if (entry) containerRef.current?.scrollTo({ top: entry.top - PAGE_GAP, behavior: 'smooth' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goToPageToken])

  if (!doc || !proxy) {
    return (
      <div className="flex h-full w-full items-center justify-center text-sm text-[var(--color-text-muted)]">
        Kein Dokument geöffnet. Öffne eine PDF-Datei oder ziehe sie in dieses Fenster.
      </div>
    )
  }

  const overscan = 800

  return (
    <div
      ref={containerRef}
      className="scrollbar-thin relative h-full w-full overflow-auto bg-[var(--color-surface-alt)]"
      onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
    >
      <div style={{ height: totalHeight, position: 'relative' }}>
        {pageLayout.map((entry) => {
          const meta = doc.pages[entry.index]
          const active = entry.top + entry.height >= scrollTop - overscan && entry.top <= scrollTop + viewportHeight + overscan
          return (
            <div key={entry.index} style={{ position: 'absolute', top: entry.top, left: 0, right: 0 }}>
              <PageView
                proxy={proxy}
                documentId={doc.id}
                pageIndex={entry.index}
                scale={effectiveScale}
                viewRotation={viewRotation}
                baseWidthPt={meta.size.widthPt}
                baseHeightPt={meta.size.heightPt}
                active={active}
                searchMatches={matches.filter((m) => m.pageIndex === entry.index)}
                activeMatchIndex={activeMatchIndex ?? undefined}
              />
            </div>
          )
        })}
      </div>
      <ScrollToMatchEffect
        matchPageIndex={activeMatchIndex != null ? matches[activeMatchIndex]?.pageIndex : undefined}
        documentId={doc.id}
      />
      <ZoomSync setLastEffectiveScale={setLastEffectiveScale} effectiveScale={effectiveScale} />
    </div>
  )
}

function ScrollToMatchEffect({ matchPageIndex, documentId }: { matchPageIndex: number | undefined; documentId: string }) {
  useEffect(() => {
    if (matchPageIndex == null) return
    document.getElementById(`page-${documentId}-${matchPageIndex}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [matchPageIndex, documentId])
  return null
}

function ZoomSync({
  setLastEffectiveScale,
  effectiveScale,
}: {
  setLastEffectiveScale: (s: number) => void
  effectiveScale: number
}) {
  useEffect(() => {
    setLastEffectiveScale(effectiveScale)
  }, [effectiveScale, setLastEffectiveScale])
  return null
}
