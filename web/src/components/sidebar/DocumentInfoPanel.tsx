import { useState } from 'react'
import { useDocumentsStore } from '@/state/documentsStore'
import { updateDocumentMetadata } from '@/pdf/metadata'

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(2)} MB`
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-2 py-1 text-xs">
      <span className="text-[var(--color-text-muted)]">{label}</span>
      <span className="truncate text-right" title={value}>
        {value || '—'}
      </span>
    </div>
  )
}

const METADATA_FIELDS: Array<{ key: 'title' | 'author' | 'subject' | 'keywords' | 'creator'; label: string }> = [
  { key: 'title', label: 'Titel' },
  { key: 'author', label: 'Autor' },
  { key: 'subject', label: 'Betreff' },
  { key: 'keywords', label: 'Keywords' },
  { key: 'creator', label: 'Creator' },
]

export default function DocumentInfoPanel() {
  const doc = useDocumentsStore((s) => s.documents.find((d) => d.id === s.activeDocumentId))
  const [draft, setDraft] = useState<Record<string, string>>({})

  if (!doc) return <div className="p-4 text-xs text-[var(--color-text-muted)]">Kein Dokument geöffnet.</div>

  const firstPage = doc.pages[0]

  return (
    <div className="scrollbar-thin h-full overflow-y-auto p-3">
      <h3 className="mb-2 text-xs font-semibold uppercase text-[var(--color-text-muted)]">Dokument</h3>
      <Row label="Dateiname" value={doc.fileName} />
      <Row label="Dateigröße" value={formatBytes(doc.fileSizeBytes)} />
      <Row label="Seiten" value={String(doc.numPages)} />
      <Row label="Seitengröße" value={firstPage ? `${Math.round(firstPage.size.widthPt)} × ${Math.round(firstPage.size.heightPt)} pt` : '—'} />
      <Row label="PDF-Version" value={doc.pdfVersion ?? '—'} />
      <Row label="Verschlüsselt" value={doc.security.encrypted ? 'Ja' : 'Nein'} />

      <h3 className="mb-2 mt-4 text-xs font-semibold uppercase text-[var(--color-text-muted)]">Metadaten</h3>
      {METADATA_FIELDS.map((f) => (
        <label key={f.key} className="mb-2 flex flex-col gap-1 text-xs">
          <span className="text-[var(--color-text-muted)]">{f.label}</span>
          <input
            defaultValue={doc.info[f.key] ?? ''}
            onChange={(e) => setDraft((d) => ({ ...d, [f.key]: e.target.value }))}
            onBlur={(e) => updateDocumentMetadata(doc.id, { [f.key]: e.target.value })}
            className="rounded border border-[var(--color-border)] bg-transparent p-1"
          />
        </label>
      ))}
      <p className="mt-1 text-[10px] text-[var(--color-text-muted)]">{Object.keys(draft).length > 0 ? 'Änderungen werden beim Verlassen des Feldes gespeichert.' : ''}</p>
    </div>
  )
}
