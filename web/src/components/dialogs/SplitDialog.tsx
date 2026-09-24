import { useState } from 'react'
import Modal from '@/components/common/Modal'
import { useDocumentsStore } from '@/state/documentsStore'
import { splitDocumentToTabs, splitEvenlyIntoRanges, type SplitRange } from '@/pdf/pageOps'

function parseRanges(input: string, numPages: number): SplitRange[] {
  const ranges: SplitRange[] = []
  let part = 1
  for (const chunk of input.split(',').map((c) => c.trim()).filter(Boolean)) {
    const m = chunk.match(/^(\d+)(?:-(\d+))?$/)
    if (!m) continue
    const from = Math.max(1, parseInt(m[1], 10)) - 1
    const to = Math.min(numPages, parseInt(m[2] ?? m[1], 10)) - 1
    if (from <= to) ranges.push({ from, to, name: `Teil_${part++}.pdf` })
  }
  return ranges
}

export default function SplitDialog({ documentId: liveDocumentId, onClose }: { documentId: string; onClose: () => void }) {
  // Snapshot the target document id once: splitting opens new tabs, which
  // would otherwise shift `activeDocumentId` (and thus a live prop) out
  // from under this dialog mid-operation.
  const [documentId] = useState(liveDocumentId)
  const doc = useDocumentsStore((s) => s.documents.find((d) => d.id === documentId))
  const [mode, setMode] = useState<'every-page' | 'every-n' | 'ranges'>('every-n')
  const [everyN, setEveryN] = useState(1)
  const [rangeInput, setRangeInput] = useState('')
  const [busy, setBusy] = useState(false)

  if (!doc) return null

  const submit = async () => {
    setBusy(true)
    try {
      let ranges: SplitRange[]
      if (mode === 'every-page') ranges = splitEvenlyIntoRanges(doc.numPages, 1, doc.fileName.replace(/\.pdf$/i, ''))
      else if (mode === 'every-n') ranges = splitEvenlyIntoRanges(doc.numPages, everyN, doc.fileName.replace(/\.pdf$/i, ''))
      else ranges = parseRanges(rangeInput, doc.numPages)
      if (ranges.length === 0) return
      await splitDocumentToTabs(documentId, ranges)
      onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={`"${doc.fileName}" aufteilen`} onClose={onClose}>
      <div className="mb-4 flex flex-col gap-2 text-sm">
        <label className="flex items-center gap-2">
          <input type="radio" checked={mode === 'every-page'} onChange={() => setMode('every-page')} />
          Jede Seite als eigene Datei ({doc.numPages} Dateien)
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" checked={mode === 'every-n'} onChange={() => setMode('every-n')} />
          Alle
          <input
            type="number"
            min={1}
            max={doc.numPages}
            value={everyN}
            onChange={(e) => setEveryN(Number(e.target.value))}
            className="w-16 rounded border border-[var(--color-border)] bg-transparent p-1"
            disabled={mode !== 'every-n'}
          />
          Seiten
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" checked={mode === 'ranges'} onChange={() => setMode('ranges')} />
          Benutzerdefinierte Bereiche
        </label>
        {mode === 'ranges' && (
          <input
            value={rangeInput}
            onChange={(e) => setRangeInput(e.target.value)}
            placeholder="z. B. 1-3, 5, 7-9"
            className="rounded border border-[var(--color-border)] bg-transparent p-1.5 text-sm"
          />
        )}
      </div>
      <div className="flex justify-end">
        <button disabled={busy} onClick={submit} className="rounded bg-[var(--color-accent)] px-4 py-2 text-sm text-[var(--color-accent-contrast)] disabled:opacity-50">
          {busy ? 'Teile auf…' : 'Aufteilen'}
        </button>
      </div>
    </Modal>
  )
}
