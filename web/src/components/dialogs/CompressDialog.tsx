import { useState } from 'react'
import Modal from '@/components/common/Modal'
import { useDocumentsStore } from '@/state/documentsStore'
import { compressDocument, type CompressionLevel, type CompressionResult } from '@/pdf/compression'

const LEVELS: Array<{ id: CompressionLevel; label: string; hint: string }> = [
  { id: 'max-quality', label: 'Maximale Qualität', hint: 'nur Struktur-Optimierung, keine Bildkompression' },
  { id: 'high', label: 'Hohe Qualität', hint: 'leichte Bildkompression' },
  { id: 'medium', label: 'Mittlere Qualität', hint: 'ausgewogen' },
  { id: 'max-compression', label: 'Maximale Kompression', hint: 'kleinste Dateigröße' },
]

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(2)} MB`
}

export default function CompressDialog({ documentId, onClose }: { documentId: string; onClose: () => void }) {
  const doc = useDocumentsStore((s) => s.documents.find((d) => d.id === documentId))
  const [level, setLevel] = useState<CompressionLevel>('medium')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<CompressionResult | null>(null)

  if (!doc) return null

  const run = async () => {
    setBusy(true)
    try {
      setResult(await compressDocument(documentId, level))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title="PDF komprimieren" onClose={onClose}>
      <div className="mb-4 flex flex-col gap-2">
        {LEVELS.map((l) => (
          <label key={l.id} className="flex items-center gap-2 rounded border border-[var(--color-border)] p-2 text-sm">
            <input type="radio" checked={level === l.id} onChange={() => setLevel(l.id)} />
            <span className="flex-1">{l.label}</span>
            <span className="text-xs text-[var(--color-text-muted)]">{l.hint}</span>
          </label>
        ))}
      </div>

      {result && (
        <div className="mb-4 rounded border border-green-400/50 bg-green-400/10 p-3 text-sm">
          <div className="flex items-center justify-between">
            <span>{formatBytes(result.beforeBytes)}</span>
            <span>→</span>
            <span className="font-semibold">{formatBytes(result.afterBytes)}</span>
          </div>
          <div className="mt-1 text-xs text-[var(--color-text-muted)]">
            Kompressionsrate: {result.ratioPercent}% · {result.imagesRecompressed} Bild(er) neu komprimiert
          </div>
        </div>
      )}

      <div className="flex justify-end gap-2">
        <button onClick={onClose} className="rounded border border-[var(--color-border)] px-4 py-2 text-sm">
          Schließen
        </button>
        <button disabled={busy} onClick={run} className="rounded bg-[var(--color-accent)] px-4 py-2 text-sm text-[var(--color-accent-contrast)] disabled:opacity-50">
          {busy ? 'Komprimiere…' : 'Komprimieren'}
        </button>
      </div>
    </Modal>
  )
}
