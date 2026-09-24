import { useAnnotationsStore, EMPTY_ANNOTATIONS } from '@/state/annotationsStore'
import { useFormsStore, EMPTY_FIELDS } from '@/state/formsStore'
import { useDocumentsStore } from '@/state/documentsStore'
import { runUpdateAnnotation, runRemoveAnnotation } from '@/annotations/commands'
import type { Annotation } from '@/types/annotation'
import FormFieldProperties from './FormFieldProperties'

const FONT_FAMILIES = ['Inter, sans-serif', 'Georgia, serif', 'Courier New, monospace', 'Arial, sans-serif']

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="mb-2 flex flex-col gap-1 text-xs">
      <span className="text-[var(--color-text-muted)]">{label}</span>
      {children}
    </label>
  )
}

export default function PropertiesPanel() {
  const doc = useDocumentsStore((s) => s.documents.find((d) => d.id === s.activeDocumentId))
  const selectedId = useAnnotationsStore((s) => s.selectedId)
  const annotations = useAnnotationsStore((s) => (doc ? s.byDocument[doc.id] ?? EMPTY_ANNOTATIONS : EMPTY_ANNOTATIONS))
  const annotation = annotations.find((a) => a.id === selectedId)
  const selectedFieldId = useFormsStore((s) => s.selectedFieldId)
  const fields = useFormsStore((s) => (doc ? s.byDocument[doc.id] ?? EMPTY_FIELDS : EMPTY_FIELDS))
  const field = fields.find((f) => f.id === selectedFieldId)

  if (!doc) return <div className="p-4 text-xs text-[var(--color-text-muted)]">Kein Dokument geöffnet.</div>
  if (field) return <FormFieldProperties documentId={doc.id} field={field} />
  if (!annotation) return <div className="p-4 text-xs text-[var(--color-text-muted)]">Kein Objekt ausgewählt.</div>

  const update = (patch: Partial<Annotation>) => runUpdateAnnotation(doc.id, annotation, patch, 'Eigenschaft ändern')

  return (
    <div className="scrollbar-thin h-full overflow-y-auto p-3">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{annotation.type}</span>
        <button
          onClick={() => runRemoveAnnotation(doc.id, annotation)}
          className="rounded bg-red-500/10 px-2 py-1 text-xs text-red-600 hover:bg-red-500/20"
        >
          Löschen
        </button>
      </div>

      {'color' in annotation && (
        <Field label="Farbe">
          <input type="color" value={annotation.color} onChange={(e) => update({ color: e.target.value })} className="h-8 w-full" />
        </Field>
      )}

      <Field label="Deckkraft">
        <input
          type="range"
          min={0.1}
          max={1}
          step={0.05}
          value={annotation.opacity}
          onChange={(e) => update({ opacity: Number(e.target.value) })}
        />
      </Field>

      {(annotation.type === 'rectangle' ||
        annotation.type === 'circle' ||
        annotation.type === 'line' ||
        annotation.type === 'arrow' ||
        annotation.type === 'freehand') && (
        <Field label="Strichstärke">
          <input
            type="range"
            min={1}
            max={12}
            value={'strokeWidth' in annotation ? annotation.strokeWidth : 2}
            onChange={(e) => update({ strokeWidth: Number(e.target.value) } as Partial<Annotation>)}
          />
        </Field>
      )}

      {annotation.type === 'textbox' && (
        <>
          <Field label="Schriftart">
            <select value={annotation.fontFamily} onChange={(e) => update({ fontFamily: e.target.value })} className="rounded border border-[var(--color-border)] bg-transparent p-1">
              {FONT_FAMILIES.map((f) => (
                <option key={f} value={f}>
                  {f.split(',')[0]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Schriftgröße">
            <input type="number" min={6} max={144} value={annotation.fontSize} onChange={(e) => update({ fontSize: Number(e.target.value) })} className="rounded border border-[var(--color-border)] bg-transparent p-1" />
          </Field>
          <div className="mb-2 flex gap-1">
            <button onClick={() => update({ bold: !annotation.bold })} className={`flex-1 rounded border px-2 py-1 text-xs font-bold ${annotation.bold ? 'border-[var(--color-accent)] text-[var(--color-accent)]' : 'border-[var(--color-border)]'}`}>B</button>
            <button onClick={() => update({ italic: !annotation.italic })} className={`flex-1 rounded border px-2 py-1 text-xs italic ${annotation.italic ? 'border-[var(--color-accent)] text-[var(--color-accent)]' : 'border-[var(--color-border)]'}`}>I</button>
            <button onClick={() => update({ underline: !annotation.underline })} className={`flex-1 rounded border px-2 py-1 text-xs underline ${annotation.underline ? 'border-[var(--color-accent)] text-[var(--color-accent)]' : 'border-[var(--color-border)]'}`}>U</button>
          </div>
          <Field label="Ausrichtung">
            <div className="flex gap-1">
              {(['left', 'center', 'right', 'justify'] as const).map((a) => (
                <button
                  key={a}
                  onClick={() => update({ align: a })}
                  className={`flex-1 rounded border px-1 py-1 text-[10px] ${annotation.align === a ? 'border-[var(--color-accent)] text-[var(--color-accent)]' : 'border-[var(--color-border)]'}`}
                >
                  {a}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Zeilenabstand">
            <input type="range" min={1} max={2.5} step={0.1} value={annotation.lineHeight} onChange={(e) => update({ lineHeight: Number(e.target.value) })} />
          </Field>
          <Field label="Hintergrundfarbe">
            <input
              type="color"
              value={annotation.backgroundColor ?? '#ffffff'}
              onChange={(e) => update({ backgroundColor: e.target.value })}
            />
          </Field>
        </>
      )}

      {annotation.type === 'stamp' && (
        <Field label="Text">
          <input value={annotation.label} onChange={(e) => update({ label: e.target.value } as Partial<Annotation>)} className="rounded border border-[var(--color-border)] bg-transparent p-1" />
        </Field>
      )}

      {annotation.type === 'note' && (
        <Field label="Notiztext">
          <textarea
            value={annotation.text}
            onChange={(e) => update({ text: e.target.value } as Partial<Annotation>)}
            rows={4}
            className="rounded border border-[var(--color-border)] bg-transparent p-1"
          />
        </Field>
      )}

      <Field label="Position (pt)">
        <div className="flex gap-1">
          <input type="number" value={Math.round(annotation.x)} onChange={(e) => update({ x: Number(e.target.value) })} className="w-1/2 rounded border border-[var(--color-border)] bg-transparent p-1" />
          <input type="number" value={Math.round(annotation.y)} onChange={(e) => update({ y: Number(e.target.value) })} className="w-1/2 rounded border border-[var(--color-border)] bg-transparent p-1" />
        </div>
      </Field>
      <Field label="Größe (pt)">
        <div className="flex gap-1">
          <input type="number" value={Math.round(annotation.width)} onChange={(e) => update({ width: Number(e.target.value) })} className="w-1/2 rounded border border-[var(--color-border)] bg-transparent p-1" />
          <input type="number" value={Math.round(annotation.height)} onChange={(e) => update({ height: Number(e.target.value) })} className="w-1/2 rounded border border-[var(--color-border)] bg-transparent p-1" />
        </div>
      </Field>
    </div>
  )
}
