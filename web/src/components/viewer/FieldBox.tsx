import { useCallback, useRef, type PropsWithChildren } from 'react'
import { useFormsStore } from '@/state/formsStore'
import { useUiStore } from '@/state/uiStore'
import { runUpdateField, runRemoveField } from '@/forms/commands'
import type { FormField } from '@/types/form'

const HANDLES: Array<{ key: string; cursor: string; dx: 0 | 0.5 | 1; dy: 0 | 0.5 | 1 }> = [
  { key: 'nw', cursor: 'nwse-resize', dx: 0, dy: 0 },
  { key: 'ne', cursor: 'nesw-resize', dx: 1, dy: 0 },
  { key: 'se', cursor: 'nwse-resize', dx: 1, dy: 1 },
  { key: 'sw', cursor: 'nesw-resize', dx: 0, dy: 1 },
]

export default function FieldBox({ documentId, field, scale, children }: PropsWithChildren<{ documentId: string; field: FormField; scale: number }>) {
  const selectedId = useFormsStore((s) => s.selectedFieldId)
  const setSelected = useFormsStore((s) => s.setSelected)
  const activeTool = useUiStore((s) => s.activeTool)
  const selected = selectedId === field.id
  const isSelectMode = activeTool === 'select'
  const dragState = useRef<{ startX: number; startY: number; orig: { x: number; y: number; width: number; height: number }; handle?: string } | null>(null)

  const commit = useCallback((patch: Partial<FormField>) => runUpdateField(documentId, field, patch, 'Move/resize field'), [documentId, field])

  const onPointerDownMove = useCallback(
    (e: React.PointerEvent) => {
      if (!isSelectMode) return
      e.stopPropagation()
      setSelected(field.id)
      ;(e.target as Element).setPointerCapture(e.pointerId)
      dragState.current = { startX: e.clientX, startY: e.clientY, orig: { x: field.x, y: field.y, width: field.width, height: field.height } }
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
    [isSelectMode, setSelected, field, scale, commit],
  )

  const onHandlePointerDown = useCallback(
    (handle: string) => (e: React.PointerEvent) => {
      e.stopPropagation()
      dragState.current = { startX: e.clientX, startY: e.clientY, orig: { x: field.x, y: field.y, width: field.width, height: field.height }, handle }
      const onMove = (ev: PointerEvent) => {
        if (!dragState.current) return
        const dx = (ev.clientX - dragState.current.startX) / scale
        const dy = (ev.clientY - dragState.current.startY) / scale
        const o = dragState.current.orig
        let { x, y, width, height } = o
        if (handle.includes('e')) width = Math.max(16, o.width + dx)
        if (handle.includes('s')) height = Math.max(12, o.height + dy)
        if (handle.includes('w')) {
          width = Math.max(16, o.width - dx)
          x = o.x + dx
        }
        if (handle.includes('n')) {
          height = Math.max(12, o.height - dy)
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
    [field, scale, commit],
  )

  return (
    <div
      role="presentation"
      tabIndex={selected ? 0 : -1}
      onPointerDown={onPointerDownMove}
      onKeyDown={(e) => {
        if ((e.key === 'Delete' || e.key === 'Backspace') && selected) {
          runRemoveField(documentId, field)
          setSelected(null)
        }
      }}
      className="absolute border border-dashed"
      style={{
        left: field.x * scale,
        top: field.y * scale,
        width: field.width * scale,
        height: field.height * scale,
        borderColor: selected ? '#2563eb' : '#0ea5e9',
        background: 'rgba(14, 165, 233, 0.08)',
        cursor: isSelectMode ? 'move' : 'default',
        pointerEvents: isSelectMode ? 'auto' : 'none',
      }}
    >
      {children}
      {selected && isSelectMode && (
        <>
          {HANDLES.map((h) => (
            <div
              key={h.key}
              onPointerDown={onHandlePointerDown(h.key)}
              className="absolute h-2.5 w-2.5 rounded-sm border border-blue-600 bg-white"
              style={{ left: `${h.dx * 100}%`, top: `${h.dy * 100}%`, transform: 'translate(-50%, -50%)', cursor: h.cursor, pointerEvents: 'auto' }}
            />
          ))}
        </>
      )}
    </div>
  )
}
