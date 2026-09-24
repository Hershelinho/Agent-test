import { runUpdateField, runRemoveField } from '@/forms/commands'
import type { FormField } from '@/types/form'

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="mb-2 flex flex-col gap-1 text-xs">
      <span className="text-[var(--color-text-muted)]">{label}</span>
      {children}
    </label>
  )
}

export default function FormFieldProperties({ documentId, field }: { documentId: string; field: FormField }) {
  const update = (patch: Partial<FormField>) => runUpdateField(documentId, field, patch, 'Feldeigenschaft ändern')

  return (
    <div className="scrollbar-thin h-full overflow-y-auto p-3">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">Formularfeld · {field.type}</span>
        <button onClick={() => runRemoveField(documentId, field)} className="rounded bg-red-500/10 px-2 py-1 text-xs text-red-600 hover:bg-red-500/20">
          Löschen
        </button>
      </div>

      <Field label="Feldname">
        <input value={field.name} onChange={(e) => update({ name: e.target.value })} className="rounded border border-[var(--color-border)] bg-transparent p-1" />
      </Field>

      {field.type === 'radio' && (
        <Field label="Gruppenname">
          <input value={field.groupName ?? ''} onChange={(e) => update({ groupName: e.target.value })} className="rounded border border-[var(--color-border)] bg-transparent p-1" />
        </Field>
      )}

      {(field.type === 'text' || field.type === 'dropdown' || field.type === 'listbox' || field.type === 'button' || field.type === 'radio') && (
        <Field label={field.type === 'radio' ? 'Options-Wert dieses Buttons' : field.type === 'button' ? 'Beschriftung' : 'Standardwert'}>
          <input value={field.defaultValue ?? ''} onChange={(e) => update({ defaultValue: e.target.value })} className="rounded border border-[var(--color-border)] bg-transparent p-1" />
        </Field>
      )}

      {field.type === 'radio' && (
        <label className="mb-2 flex items-center gap-2 text-xs">
          <input type="checkbox" checked={field.value === 'selected'} onChange={(e) => update({ value: e.target.checked ? 'selected' : undefined })} />
          Standardmäßig ausgewählt
        </label>
      )}

      {field.type === 'checkbox' && (
        <label className="mb-2 flex items-center gap-2 text-xs">
          <input type="checkbox" checked={field.defaultValue === 'true'} onChange={(e) => update({ defaultValue: e.target.checked ? 'true' : 'false' })} />
          Standardmäßig aktiviert
        </label>
      )}

      {(field.type === 'dropdown' || field.type === 'listbox') && (
        <Field label="Optionen (eine pro Zeile)">
          <textarea
            rows={4}
            defaultValue={(field.options ?? []).map((o) => o.value).join('\n')}
            onBlur={(e) =>
              update({
                options: e.target.value
                  .split('\n')
                  .map((v) => v.trim())
                  .filter(Boolean)
                  .map((v) => ({ label: v, value: v })),
              })
            }
            className="rounded border border-[var(--color-border)] bg-transparent p-1"
          />
        </Field>
      )}

      <label className="mb-2 flex items-center gap-2 text-xs">
        <input type="checkbox" checked={field.required} onChange={(e) => update({ required: e.target.checked })} />
        Pflichtfeld
      </label>

      <label className="mb-2 flex items-center gap-2 text-xs">
        <input type="checkbox" checked={field.readOnly ?? false} onChange={(e) => update({ readOnly: e.target.checked })} />
        Schreibgeschützt
      </label>

      {(field.type === 'text' || field.type === 'dropdown' || field.type === 'listbox') && (
        <>
          <Field label="Schriftgröße">
            <input type="number" min={6} max={48} value={field.fontSize} onChange={(e) => update({ fontSize: Number(e.target.value) })} className="rounded border border-[var(--color-border)] bg-transparent p-1" />
          </Field>
          <Field label="Schriftfarbe">
            <input type="color" value={field.fontColor} onChange={(e) => update({ fontColor: e.target.value })} />
          </Field>
        </>
      )}

      <Field label="Tab-Reihenfolge">
        <input type="number" min={0} value={field.tabOrder} onChange={(e) => update({ tabOrder: Number(e.target.value) })} className="rounded border border-[var(--color-border)] bg-transparent p-1" />
      </Field>

      {field.type === 'text' && (
        <Field label="Validierungsmuster (RegEx, optional)">
          <input
            value={field.validationPattern ?? ''}
            onChange={(e) => update({ validationPattern: e.target.value })}
            placeholder="z. B. ^[0-9]+$"
            className="rounded border border-[var(--color-border)] bg-transparent p-1"
          />
        </Field>
      )}
    </div>
  )
}
