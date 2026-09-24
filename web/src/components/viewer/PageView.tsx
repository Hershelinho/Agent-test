import { useEffect, useRef, useState } from 'react'
import { pdfjsLib, type PdfjsDocumentProxy } from '@/pdf/pdfjs'
import type { SearchMatch } from '@/types/document'
import AnnotationLayer from '@/components/viewer/AnnotationLayer'
import FormFieldLayer from '@/components/viewer/FormFieldLayer'

interface PageViewProps {
  proxy: PdfjsDocumentProxy
  documentId: string
  pageIndex: number
  scale: number
  viewRotation: number
  baseWidthPt: number
  baseHeightPt: number
  active: boolean
  searchMatches?: SearchMatch[]
  activeMatchIndex?: number | null
}

/**
 * Renders a single PDF page: raster canvas + selectable text layer + link
 * layer + annotation overlay.
 *
 * Coordinate model: pdf.js/pdf-lib content is rendered at the page's own
 * intrinsic rotation ("natural" orientation, i.e. `page.rotate`), and any
 * *additional* view-only rotation the user applies (§2, `viewRotation`,
 * does not touch the document) is layered on top as a pure CSS transform
 * on the wrapper. This keeps every annotation's (x, y, width, height) in
 * one stable "natural page space" regardless of how the user is currently
 * viewing the page, which is exactly the space search-match rects and the
 * PDF export/bake step also use -- so annotations never jump around when
 * the view is rotated, and exporting them back into the PDF is a single
 * consistent transform.
 */
export default function PageView({
  proxy,
  documentId,
  pageIndex,
  scale,
  viewRotation,
  baseWidthPt,
  baseHeightPt,
  active,
  searchMatches,
  activeMatchIndex,
}: PageViewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const textLayerRef = useRef<HTMLDivElement>(null)
  const linkLayerRef = useRef<HTMLDivElement>(null)
  const renderTaskRef = useRef<ReturnType<pdfjsLib.PDFPageProxy['render']> | null>(null)
  const [naturalDims, setNaturalDims] = useState({ width: baseWidthPt * scale, height: baseHeightPt * scale })

  const rotatedOdd = viewRotation % 180 !== 0
  const outerWidth = rotatedOdd ? naturalDims.height : naturalDims.width
  const outerHeight = rotatedOdd ? naturalDims.width : naturalDims.height

  useEffect(() => {
    if (!active) return
    let cancelled = false

    async function render() {
      const page = await proxy.getPage(pageIndex + 1)
      if (cancelled) return
      const viewport = page.getViewport({ scale, rotation: page.rotate })
      setNaturalDims({ width: viewport.width, height: viewport.height })

      const canvas = canvasRef.current
      if (!canvas) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.ceil(viewport.width * dpr)
      canvas.height = Math.ceil(viewport.height * dpr)
      canvas.style.width = `${viewport.width}px`
      canvas.style.height = `${viewport.height}px`
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      renderTaskRef.current?.cancel()
      const task = page.render({ canvasContext: ctx, viewport })
      renderTaskRef.current = task
      try {
        await task.promise
      } catch (err) {
        if (!(err instanceof Error) || err.name !== 'RenderingCancelledException') {
          console.error('Page render failed', err)
        }
        return
      }
      if (cancelled) return

      if (textLayerRef.current) {
        textLayerRef.current.innerHTML = ''
        const textLayer = new pdfjsLib.TextLayer({
          textContentSource: page.streamTextContent(),
          container: textLayerRef.current,
          viewport,
        })
        await textLayer.render()
      }

      if (linkLayerRef.current) {
        linkLayerRef.current.innerHTML = ''
        const annotations = await page.getAnnotations({ intent: 'display' })
        for (const ann of annotations) {
          if (ann.subtype !== 'Link') continue
          const rect = pdfjsLib.Util.normalizeRect(ann.rect)
          const [x1, y1] = viewport.convertToViewportPoint(rect[0], rect[1])
          const [x2, y2] = viewport.convertToViewportPoint(rect[2], rect[3])
          const el = document.createElement(ann.url || ann.unsafeUrl ? 'a' : 'div')
          el.style.position = 'absolute'
          el.style.left = `${Math.min(x1, x2)}px`
          el.style.top = `${Math.min(y1, y2)}px`
          el.style.width = `${Math.abs(x2 - x1)}px`
          el.style.height = `${Math.abs(y2 - y1)}px`
          el.style.cursor = 'pointer'
          if (ann.url || ann.unsafeUrl) {
            ;(el as HTMLAnchorElement).href = ann.url || ann.unsafeUrl
            ;(el as HTMLAnchorElement).target = '_blank'
            ;(el as HTMLAnchorElement).rel = 'noopener noreferrer'
          } else if (typeof ann.dest === 'string' || Array.isArray(ann.dest)) {
            el.addEventListener('click', async () => {
              try {
                const dest = typeof ann.dest === 'string' ? await proxy.getDestination(ann.dest) : ann.dest
                if (dest && dest[0] != null) {
                  const idx = await proxy.getPageIndex(dest[0])
                  document
                    .getElementById(`page-${documentId}-${idx}`)
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }
              } catch (err) {
                console.warn('Failed to resolve internal link', err)
              }
            })
          }
          linkLayerRef.current.appendChild(el)
        }
      }
    }

    render()
    return () => {
      cancelled = true
      renderTaskRef.current?.cancel()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proxy, pageIndex, scale, active])

  return (
    <div
      id={`page-${documentId}-${pageIndex}`}
      className="relative mx-auto my-3"
      style={{ width: outerWidth, height: outerHeight }}
      data-page-index={pageIndex}
    >
      {active ? (
        <div
          className="page absolute bg-white shadow-md"
          style={{
            width: naturalDims.width,
            height: naturalDims.height,
            top: '50%',
            left: '50%',
            transform: `translate(-50%, -50%) rotate(${viewRotation}deg)`,
          }}
        >
          <canvas ref={canvasRef} className="block" />
          <div ref={textLayerRef} className="textLayer" />
          <div ref={linkLayerRef} className="absolute inset-0" />
          {searchMatches && searchMatches.length > 0 && (
            <div className="pointer-events-none absolute inset-0">
              {searchMatches.map((m, i) => (
                <div
                  key={`${m.pageIndex}-${m.matchIndex}-${i}`}
                  className={
                    activeMatchIndex === m.matchIndex
                      ? 'absolute bg-orange-400/70 ring-2 ring-orange-500'
                      : 'absolute bg-yellow-300/50'
                  }
                  style={{
                    left: m.rects[0].x * scale,
                    top: m.rects[0].y * scale,
                    width: m.rects[0].width * scale,
                    height: m.rects[0].height * scale,
                  }}
                />
              ))}
            </div>
          )}
          <AnnotationLayer documentId={documentId} pageIndex={pageIndex} scale={scale} />
          <FormFieldLayer documentId={documentId} pageIndex={pageIndex} scale={scale} />
        </div>
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-white text-xs text-gray-400 shadow-md">…</div>
      )}
    </div>
  )
}
