import { useCallback, useRef, type PropsWithChildren } from 'react'
import { useAnnotationsStore } from '@/state/annotationsStore'
import { useUiStore } from '@/state/uiStore'
import { runUpdateAnnotation, runRemoveAnnotation } from '@/annotations/commands'
import type { Annotation } from '@/types/annotation'

interface AnnotationBoxProps {
  documentId: string
  annotation: Annotation
  scale: number
  resizable?: boolean
  onDoubleClick?: () => void
}

const HANDLES: Array<{ key: string; cursor: string; dx: 0 | 0.5 | 1; dy: 0 | 0.5 | 1 }> = [
  { key: 'nw', cursor: 'nwse-resize', dx: 0, dy: 0 },
  { key: 'n', cursor: 'ns-resize', dx: 0.5, dy: 0 },
  { key: 'ne', cursor: 'nesw-resize', dx: 1, dy: 0 },
  { key: 'e', cursor: 'ew-resize', dx: 1, dy: 0.5 },
  { key: 'se', cursor: 'nwse-resize', dx: 1, dy: 1 },
  { key: 's', cursor: 'ns-resize', dx: 0.5, dy: 1 },
  { key: 'sw', cursor: 'nesw-resize', dx: 0, dy: 1 },
  { key: 'w', cursor: 'ew-resize', dx: 0, dy: 0.5 },
]

export default function AnnotationBox({
  documentId,
  annotation,
  scale,
  resizable = true,
  children,
  onDoubleClick,
}: PropsWithChildren<AnnotationBoxProps>) {
  const selectedId = useAnnotationsStore((s) => s.selectedId)
  const setSelected = useAnnotationsStore((s) => s.setSelected)
  const activeTool = useUiStore((s) => s.activeTool)
  const selected = selectedId === annotation.id
  const isSelectMode = activeTool === 'select'
  const dragState = useRef<{
    startX: number
    startY: number
    orig: { x: number; y: number; width: number; height: number }
    handle?: string
  } | null>(null)

  const commit = useCallback(
    (patch: Partial<Annotation>) => {
      runUpdateAnnotation(documentId, annotation, patch, 'Move/resize annotation')
    },
    [documentId, annotation],
  )

  const onPointerDownMove = useCallback(
    (e: React.PointerEvent) => {
      if (!isSelectMode) return
      e.stopPropagation()
      setSelected(annotation.id)
      if (annotation.locked) return
      ;(e.target as Element).setPointerCapture(e.pointerId)
      dragState.current = {
        startX: e.clientX,
        startY: e.clientY,
        orig: { x: annotation.x, y: annotation.y, width: annotation.width, height: annotation.height },
      }
      const onMove = (ev: PointerEvent) => {
        if (!dragState.current) return
        const dx = (ev.clientX - dragState.current.startX) / scale
        const dy = (ev.clientY - dragState.current.startY) / scale
        commit({ x: dragState.current.orig.x + dx, y: dragState.current.orig.y + dy })
      }
      const onUp = () => {
        dragState.current = null
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp)
      }
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
    },
    [isSelectMode, setSelected, annotation, scale, commit],
  )

  const onHandlePointerDown = useCallback(
    (handle: string) => (e: React.PointerEvent) => {
      e.stopPropagation()
      dragState.current = {
        startX: e.clientX,
        startY: e.clientY,
        orig: { x: annotation.x, y: annotation.y, width: annotation.width, height: annotation.height },
        handle,
      }
      const onMove = (ev: PointerEvent) => {
        if (!dragState.current) return
        const dx = (ev.clientX - dragState.current.startX) / scale
        const dy = (ev.clientY - dragState.current.startY) / scale
        const o = dragState.current.orig
        let { x, y, width, height } = o
        if (handle.includes('e')) width = Math.max(8, o.width + dx)
        if (handle.includes('s')) height = Math.max(8, o.height + dy)
        if (handle.includes('w')) {
          width = Math.max(8, o.width - dx)
          x = o.x + dx
        }
        if (handle.includes('n')) {
          height = Math.max(8, o.height - dy)
          y = o.y + dy
        }
        commit({ x, y, width, height })
      }
      const onUp = () => {
        dragState.current = null
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp)
      }
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
    },
    [annotation, scale, commit],
  )

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if ((e.key === 'Delete' || e.key === 'Backspace') && selected) {
        e.preventDefault()
        runRemoveAnnotation(documentId, annotation)
        setSelected(null)
      }
    },
    [selected, documentId, annotation, setSelected],
  )

  return (
    <div
      role="presentation"
      tabIndex={selected ? 0 : -1}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDownMove}
      onDoubleClick={onDoubleClick}
      className="absolute"
      style={{
        left: annotation.x * scale,
        top: annotation.y * scale,
        width: annotation.width * scale,
        height: annotation.height * scale,
        transform: annotation.rotationDeg ? `rotate(${annotation.rotationDeg}deg)` : undefined,
        cursor: isSelectMode ? 'move' : 'default',
        outline: selected ? '1.5px solid #2563eb' : undefined,
        pointerEvents: isSelectMode ? 'auto' : 'none',
      }}
    >
      {children}
      {selected && resizable && isSelectMode && !annotation.locked && (
        <>
          {HANDLES.map((h) => (
            <div
              key={h.key}
              onPointerDown={onHandlePointerDown(h.key)}
              className="absolute h-2.5 w-2.5 rounded-sm border border-blue-600 bg-white"
              style={{
                left: `${h.dx * 100}%`,
                top: `${h.dy * 100}%`,
                transform: 'translate(-50%, -50%)',
                cursor: h.cursor,
                pointerEvents: 'auto',
              }}
            />
          ))}
        </>
      )}
    </div>
  )
}
