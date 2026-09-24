import { useState } from 'react'
import Modal from '@/components/common/Modal'
import { useDocumentsStore } from '@/state/documentsStore'

type Format = 'txt' | 'md' | 'html' | 'docx' | 'png' | 'jpg'

const FORMATS: Array<{ id: Format; label: string }> = [
  { id: 'txt', label: 'Text (.txt)' },
  { id: 'md', label: 'Markdown (.md)' },
  { id: 'html', label: 'HTML (.html)' },
  { id: 'docx', label: 'Word (.docx)' },
  { id: 'png', label: 'Bilder (.png, ein PNG oder ZIP)' },
  { id: 'jpg', label: 'Bilder (.jpg, ein JPG oder ZIP)' },
]

export default function ConvertExportDialog({ documentId, onClose }: { documentId: string; onClose: () => void }) {
  const doc = useDocumentsStore((s) => s.documents.find((d) => d.id === documentId))
  const [format, setFormat] = useState<Format>('txt')
  const [busy, setBusy] = useState(false)

  if (!doc) return null

  const run = async () => {
    setBusy(true)
    const base = doc.fileName.replace(/\.pdf$/i, '')
    try {
      const mod = await import('@/conversion/pdfExport')
      if (format === 'txt') await mod.exportPdfAsText(documentId, `${base}.txt`)
      else if (format === 'md') await mod.exportPdfAsMarkdown(documentId, `${base}.md`)
      else if (format === 'html') await mod.exportPdfAsHtml(documentId, `${base}.html`)
      else if (format === 'docx') await mod.exportPdfAsDocx(documentId, `${base}.docx`)
      else if (format === 'png') await mod.exportPdfAsImages(documentId, base, 'png')
      else if (format === 'jpg') await mod.exportPdfAsImages(documentId, base, 'jpeg')
      onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={`"${doc.fileName}" konvertieren`} onClose={onClose}>
      <div className="mb-4 flex flex-col gap-2">
        {FORMATS.map((f) => (
          <label key={f.id} className="flex items-center gap-2 rounded border border-[var(--color-border)] p-2 text-sm">
            <input type="radio" checked={format === f.id} onChange={() => setFormat(f.id)} />
            {f.label}
          </label>
        ))}
      </div>
      <p className="mb-3 text-[11px] text-[var(--color-text-muted)]">
        Layout und Formatierung werden bestmöglich erhalten; komplexe Layouts (mehrspaltig, Tabellen) werden dabei
        vereinfacht.
      </p>
      <div className="flex justify-end">
        <button disabled={busy} onClick={run} className="rounded bg-[var(--color-accent)] px-4 py-2 text-sm text-[var(--color-accent-contrast)] disabled:opacity-50">
          {busy ? 'Konvertiere…' : 'Exportieren'}
        </button>
      </div>
    </Modal>
  )
}
