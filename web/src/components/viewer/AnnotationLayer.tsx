import { useCallback, useRef, useState } from 'react'
import { v4 as uuid } from 'uuid'
import { useAnnotationsStore, EMPTY_ANNOTATIONS } from '@/state/annotationsStore'
import { useUiStore, type ToolId } from '@/state/uiStore'
import { useSignatureStore } from '@/state/signatureStore'
import { runAddAnnotation } from '@/annotations/commands'
import AnnotationBox from './AnnotationBox'
import { renderAnnotationBody } from './AnnotationRenderers'
import type {
  Annotation,
  FreehandAnnotation,
  Point,
  ShapeAnnotation,
  TextBoxAnnotation,
} from '@/types/annotation'

interface AnnotationLayerProps {
  documentId: string
  pageIndex: number
  scale: number
}

const CREATION_TOOLS = new Set<ToolId>([
  'highlight',
  'underline',
  'strikethrough',
  'draw',
  'shape-line',
  'shape-arrow',
  'shape-rect',
  'shape-circle',
  'redact',
])

function now() {
  return Date.now()
}

function baseAnnotation(pageIndex: number, x: number, y: number, width: number, height: number) {
  return { id: uuid(), pageIndex, x, y, width, height, rotationDeg: 0, createdAt: now(), updatedAt: now() }
}

export default function AnnotationLayer({ documentId, pageIndex, scale }: AnnotationLayerProps) {
  const annotations = useAnnotationsStore((s) => s.byDocument[documentId] ?? EMPTY_ANNOTATIONS)
  const pageAnnotations = annotations.filter((a) => a.pageIndex === pageIndex)
  const activeTool = useUiStore((s) => s.activeTool)
  const setActiveTool = useUiStore((s) => s.setActiveTool)
  const setSelected = useAnnotationsStore((s) => s.setSelected)
  const layerRef = useRef<HTMLDivElement>(null)

  const [draft, setDraft] = useState<{ tool: ToolId; startX: number; startY: number; x: number; y: number; w: number; h: number; points: Point[] } | null>(
    null,
  )

  const toPdfPoint = useCallback(
    (clientX: number, clientY: number): Point => {
      const rect = layerRef.current!.getBoundingClientRect()
      return { x: (clientX - rect.left) / scale, y: (clientY - rect.top) / scale }
    },
    [scale],
  )

  const finishCreation = useCallback(
    (d: NonNullable<typeof draft>) => {
      const { tool } = d
      const x = Math.min(d.startX, d.x)
      const y = Math.min(d.startY, d.y)
      const width = Math.max(4, Math.abs(d.x - d.startX))
      const height = Math.max(4, Math.abs(d.y - d.startY))

      let annotation: Annotation | null = null
      if (tool === 'highlight' || tool === 'underline' || tool === 'strikethrough') {
        annotation = {
          ...baseAnnotation(pageIndex, x, y, width, height),
          type: tool,
          color: tool === 'highlight' ? '#fde047' : '#ef4444',
          opacity: tool === 'highlight' ? 0.45 : 1,
          quads: [{ x: 0, y: 0, width, height }],
        }
      } else if (tool === 'shape-rect' || tool === 'shape-circle' || tool === 'shape-line' || tool === 'shape-arrow') {
        const typeMap: Record<string, ShapeAnnotation['type']> = {
          'shape-rect': 'rectangle',
          'shape-circle': 'circle',
          'shape-line': 'line',
          'shape-arrow': 'arrow',
        }
        annotation = {
          ...baseAnnotation(pageIndex, x, y, width, height),
          type: typeMap[tool],
          color: '#dc2626',
          opacity: 1,
          strokeWidth: 2,
        } as ShapeAnnotation
      } else if (tool === 'draw') {
        const minX = Math.min(...d.points.map((p) => p.x))
        const minY = Math.min(...d.points.map((p) => p.y))
        const maxX = Math.max(...d.points.map((p) => p.x))
        const maxY = Math.max(...d.points.map((p) => p.y))
        annotation = {
          ...baseAnnotation(pageIndex, minX, minY, Math.max(4, maxX - minX), Math.max(4, maxY - minY)),
          type: 'freehand',
          color: '#2563eb',
          opacity: 1,
          strokeWidth: 2,
          points: d.points.map((p) => ({ x: p.x - minX, y: p.y - minY })),
        } as FreehandAnnotation
      } else if (tool === 'redact') {
        annotation = {
          ...baseAnnotation(pageIndex, x, y, width, height),
          type: 'redaction',
          color: '#000000',
          opacity: 1,
          applied: false,
          fillColor: '#000000',
        }
      }

      if (annotation) {
        runAddAnnotation(documentId, annotation)
        setSelected(annotation.id)
      }
      setDraft(null)
      setActiveTool('select')
    },
    [documentId, pageIndex, setActiveTool, setSelected],
  )

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (activeTool === 'select' || activeTool === 'hand') return

      const p = toPdfPoint(e.clientX, e.clientY)

      if (activeTool === 'note') {
        const annotation: Annotation = {
          ...baseAnnotation(pageIndex, p.x - 12, p.y - 12, 24, 24),
          type: 'note',
          color: '#fbbf24',
          opacity: 1,
          text: '',
        }
        runAddAnnotation(documentId, annotation)
        setSelected(annotation.id)
        setActiveTool('select')
        return
      }

      if (activeTool === 'sign') {
        const pending = useSignatureStore.getState()
        if (pending.pendingImageDataUrl) {
          const img = new Image()
          img.onload = () => {
            const aspect = img.naturalWidth / img.naturalHeight || 2.5
            const width = 160
            const height = width / aspect
            const annotation: Annotation = {
              ...baseAnnotation(pageIndex, p.x - width / 2, p.y - height / 2, width, height),
              type: 'signature',
              color: '#000000',
              opacity: 1,
              imageDataUrl: pending.pendingImageDataUrl!,
              kind: pending.pendingKind ?? 'drawn',
              signerName: pending.pendingSignerName ?? undefined,
              signedAt: now(),
            }
            runAddAnnotation(documentId, annotation)
            setSelected(annotation.id)
          }
          img.src = pending.pendingImageDataUrl
          useSignatureStore.getState().clearPending()
        } else {
          useSignatureStore.getState().openDialog()
        }
        setActiveTool('select')
        return
      }

      if (activeTool === 'stamp') {
        const annotation: Annotation = {
          ...baseAnnotation(pageIndex, p.x - 60, p.y - 20, 120, 40),
          type: 'stamp',
          color: '#dc2626',
          opacity: 1,
          label: 'APPROVED',
        }
        runAddAnnotation(documentId, annotation)
        setSelected(annotation.id)
        setActiveTool('select')
        return
      }

      if (activeTool === 'add-text' || activeTool === 'edit-text') {
        let text = ''
        let width = 160
        let height = 28
        let fontSize = 14
        let x = p.x
        let y = p.y - 14

        if (activeTool === 'edit-text') {
          const span = (e.target as HTMLElement).closest('.textLayer span') as HTMLElement | null
          if (span) {
            const spanRect = span.getBoundingClientRect()
            const layerRect = layerRef.current!.getBoundingClientRect()
            x = (spanRect.left - layerRect.left) / scale
            y = (spanRect.top - layerRect.top) / scale
            width = spanRect.width / scale
            height = spanRect.height / scale
            text = span.textContent ?? ''
            fontSize = parseFloat(getComputedStyle(span).fontSize) / scale || 14
          }
        }

        const annotation: TextBoxAnnotation = {
          ...baseAnnotation(pageIndex, x, y, Math.max(width, 40), Math.max(height, fontSize * 1.4)),
          type: 'textbox',
          text,
          fontFamily: 'Inter, sans-serif',
          fontSize,
          bold: false,
          italic: false,
          underline: false,
          align: 'left',
          lineHeight: 1.3,
          color: '#111827',
          opacity: 1,
          backgroundColor: activeTool === 'edit-text' ? '#ffffff' : undefined,
        }
        runAddAnnotation(documentId, annotation)
        setSelected(annotation.id)
        setActiveTool('select')
        return
      }

      if (CREATION_TOOLS.has(activeTool)) {
        ;(e.target as Element).setPointerCapture(e.pointerId)
        setDraft({ tool: activeTool, startX: p.x, startY: p.y, x: p.x, y: p.y, w: 0, h: 0, points: [p] })
      }
    },
    [activeTool, documentId, pageIndex, scale, setActiveTool, setSelected, toPdfPoint],
  )

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!draft) return
      const p = toPdfPoint(e.clientX, e.clientY)
      setDraft((d) => (d ? { ...d, x: p.x, y: p.y, points: d.tool === 'draw' ? [...d.points, p] : d.points } : d))
    },
    [draft, toPdfPoint],
  )

  const onPointerUp = useCallback(() => {
    if (draft) finishCreation(draft)
  }, [draft, finishCreation])

  const onLayerPointerDown = useCallback(() => {
    if (activeTool === 'select') setSelected(null)
  }, [activeTool, setSelected])

  return (
    <div
      ref={layerRef}
      className="absolute inset-0"
      style={{ pointerEvents: activeTool === 'select' ? 'none' : 'auto', cursor: activeTool === 'select' ? 'default' : 'crosshair' }}
      onPointerDown={(e) => {
        onLayerPointerDown()
        onPointerDown(e)
      }}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
    >
      <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        {pageAnnotations.map((a) => (
          <div key={a.id} style={{ pointerEvents: 'auto' }}>
            <AnnotationBox documentId={documentId} annotation={a} scale={scale}>
              {renderAnnotationBody(a, documentId, activeTool === 'select')}
            </AnnotationBox>
          </div>
        ))}
      </div>

      {draft && (
        <div
          className="pointer-events-none absolute border border-dashed border-blue-500 bg-blue-500/10"
          style={{
            left: Math.min(draft.startX, draft.x) * scale,
            top: Math.min(draft.startY, draft.y) * scale,
            width: Math.abs(draft.x - draft.startX) * scale,
            height: Math.abs(draft.y - draft.startY) * scale,
          }}
        />
      )}
    </div>
  )
}
