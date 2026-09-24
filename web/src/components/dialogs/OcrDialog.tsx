import { useState } from 'react'
import Modal from '@/components/common/Modal'
import { useDocumentsStore } from '@/state/documentsStore'
import { useUiStore } from '@/state/uiStore'
import { OCR_LANGUAGES } from '@/ocr/languages'
import type { OcrProgress } from '@/ocr/ocr'

export default function OcrDialog({ documentId, onClose }: { documentId: string; onClose: () => void }) {
  const doc = useDocumentsStore((s) => s.documents.find((d) => d.id === documentId))
  const currentPage = useUiStore((s) => s.currentPage)
  const [scope, setScope] = useState<'all' | 'current' | 'range'>('all')
  const [range, setRange] = useState('')
  const [langs, setLangs] = useState<string[]>(['deu', 'eng'])
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<OcrProgress | null>(null)

  if (!doc) return null

  const parseRange = (): number[] => {
    const indices: number[] = []
    for (const chunk of range.split(',').map((c) => c.trim()).filter(Boolean)) {
      const m = chunk.match(/^(\d+)(?:-(\d+))?$/)
      if (!m) continue
      const from = Math.max(1, parseInt(m[1], 10))
      const to = Math.min(doc.numPages, parseInt(m[2] ?? m[1], 10))
      for (let i = from; i <= to; i++) indices.push(i - 1)
    }
    return indices
  }

  const run = async () => {
    const indices =
      scope === 'all' ? Array.from({ length: doc.numPages }, (_, i) => i) : scope === 'current' ? [currentPage - 1] : parseRange()
    if (indices.length === 0 || langs.length === 0) return
    setBusy(true)
    try {
      const { ocrDocument } = await import('@/ocr/ocr')
      await ocrDocument(documentId, indices, langs, setProgress)
      onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title="Texterkennung (OCR)" onClose={onClose}>
      <div className="mb-4 flex flex-col gap-2 text-sm">
        <label className="flex items-center gap-2">
          <input type="radio" checked={scope === 'all'} onChange={() => setScope('all')} />
          Gesamtes Dokument ({doc.numPages} Seiten)
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" checked={scope === 'current'} onChange={() => setScope('current')} />
          Aktuelle Seite ({currentPage})
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" checked={scope === 'range'} onChange={() => setScope('range')} />
          Seitenbereich
        </label>
        {scope === 'range' && (
          <input value={range} onChange={(e) => setRange(e.target.value)} placeholder="z. B. 1-3, 5" className="rounded border border-[var(--color-border)] bg-transparent p-1.5 text-sm" />
        )}
      </div>

      <div className="mb-4">
        <span className="mb-1 block text-xs text-[var(--color-text-muted)]">Sprachen</span>
        <div className="flex flex-wrap gap-2">
          {OCR_LANGUAGES.map((l) => (
            <label key={l.code} className="flex items-center gap-1.5 rounded border border-[var(--color-border)] px-2 py-1 text-xs">
              <input
                type="checkbox"
                checked={langs.includes(l.code)}
                onChange={(e) => setLangs((prev) => (e.target.checked ? [...prev, l.code] : prev.filter((c) => c !== l.code)))}
              />
              {l.label}
            </label>
          ))}
        </div>
      </div>

      {progress && (
        <div className="mb-4 text-xs text-[var(--color-text-muted)]">
          Seite {progress.pageIndex + 1} · {progress.status} ({Math.round(progress.progress * 100)}%)
        </div>
      )}

      <div className="flex justify-end">
        <button disabled={busy || langs.length === 0} onClick={run} className="rounded bg-[var(--color-accent)] px-4 py-2 text-sm text-[var(--color-accent-contrast)] disabled:opacity-50">
          {busy ? 'Erkenne Text…' : 'OCR starten'}
        </button>
      </div>
    </Modal>
  )
}
