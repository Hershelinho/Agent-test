import { useCallback, useMemo, useRef, useState } from 'react'
import { v4 as uuid } from 'uuid'
import { useFormsStore, EMPTY_FIELDS } from '@/state/formsStore'
import { useUiStore, type ToolId } from '@/state/uiStore'
import { runAddField } from '@/forms/commands'
import FieldBox from './FieldBox'
import type { FormField, FormFieldType } from '@/types/form'

const TOOL_TO_TYPE: Partial<Record<ToolId, FormFieldType>> = {
  'form-text': 'text',
  'form-checkbox': 'checkbox',
  'form-radio': 'radio',
  'form-dropdown': 'dropdown',
  'form-signature': 'signature',
}

const DEFAULT_SIZE: Record<FormFieldType, { width: number; height: number }> = {
  text: { width: 160, height: 24 },
  checkbox: { width: 18, height: 18 },
  radio: { width: 18, height: 18 },
  dropdown: { width: 160, height: 24 },
  listbox: { width: 160, height: 60 },
  button: { width: 100, height: 28 },
  signature: { width: 180, height: 50 },
}

function fieldLabel(f: FormField) {
  return `${f.name} (${f.type})`
}

export default function FormFieldLayer({ documentId, pageIndex, scale }: { documentId: string; pageIndex: number; scale: number }) {
  const allFields = useFormsStore((s) => s.byDocument[documentId] ?? EMPTY_FIELDS)
  const fields = useMemo(() => allFields.filter((f) => f.pageIndex === pageIndex), [allFields, pageIndex])
  const activeTool = useUiStore((s) => s.activeTool)
  const setActiveTool = useUiStore((s) => s.setActiveTool)
  const setSelected = useFormsStore((s) => s.setSelected)
  const layerRef = useRef<HTMLDivElement>(null)
  const fieldTypeCounterRef = useRef(0)
  const [dragged, setDragged] = useState<{ x: number; y: number } | null>(null)

  const creationType = TOOL_TO_TYPE[activeTool]

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (!creationType || !layerRef.current) return
      const rect = layerRef.current.getBoundingClientRect()
      const x = (e.clientX - rect.left) / scale
      const y = (e.clientY - rect.top) / scale
      const size = DEFAULT_SIZE[creationType]
      fieldTypeCounterRef.current += 1
      const field: FormField = {
        id: uuid(),
        type: creationType,
        name: `${creationType}_${fieldTypeCounterRef.current}`,
        pageIndex,
        x: x - size.width / 2,
        y: y - size.height / 2,
        width: size.width,
        height: size.height,
        required: false,
        fontSize: 11,
        fontColor: '#111827',
        tabOrder: fields.length,
        options: creationType === 'dropdown' || creationType === 'listbox' ? [{ label: 'Option 1', value: 'Option 1' }] : undefined,
        groupName: creationType === 'radio' ? 'Gruppe 1' : undefined,
      }
      runAddField(documentId, field)
      setSelected(field.id)
      setActiveTool('select')
      setDragged(null)
    },
    [creationType, scale, pageIndex, fields.length, documentId, setSelected, setActiveTool],
  )

  return (
    <div
      ref={layerRef}
      className="absolute inset-0"
      style={{ pointerEvents: creationType ? 'auto' : activeTool === 'select' ? 'none' : 'none', cursor: creationType ? 'crosshair' : undefined }}
      onPointerDown={onPointerDown}
      onPointerMove={(e) => {
        if (!creationType || !layerRef.current) return
        const rect = layerRef.current.getBoundingClientRect()
        setDragged({ x: e.clientX - rect.left, y: e.clientY - rect.top })
      }}
    >
      <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        {fields.map((f) => (
          <div key={f.id} style={{ pointerEvents: 'auto' }}>
            <FieldBox documentId={documentId} field={f} scale={scale}>
              <span className="pointer-events-none absolute -top-4 left-0 whitespace-nowrap text-[9px] text-sky-700">{fieldLabel(f)}</span>
            </FieldBox>
          </div>
        ))}
      </div>
      {creationType && dragged && (
        <div
          className="pointer-events-none absolute rounded border border-dashed border-sky-500 bg-sky-500/10"
          style={{
            left: dragged.x - (DEFAULT_SIZE[creationType].width * scale) / 2,
            top: dragged.y - (DEFAULT_SIZE[creationType].height * scale) / 2,
            width: DEFAULT_SIZE[creationType].width * scale,
            height: DEFAULT_SIZE[creationType].height * scale,
          }}
        />
      )}
    </div>
  )
}
