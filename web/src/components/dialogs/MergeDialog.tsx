import { useRef, useState } from 'react'
import { GripVertical } from 'lucide-react'
import Modal from '@/components/common/Modal'
import { useDocumentsStore } from '@/state/documentsStore'
import { mergeDocuments } from '@/pdf/pageOps'

export default function MergeDialog({ onClose }: { onClose: () => void }) {
  const documents = useDocumentsStore((s) => s.documents)
  const [order, setOrder] = useState<string[]>(documents.map((d) => d.id))
  const [outputName, setOutputName] = useState('Zusammengeführt.pdf')
  const [busy, setBusy] = useState(false)
  const dragIndex = useRef<number | null>(null)

  const byId = (id: string) => documents.find((d) => d.id === id)!

  const move = (from: number, to: number) => {
    setOrder((o) => {
      const copy = [...o]
      const [item] = copy.splice(from, 1)
      copy.splice(to, 0, item)
      return copy
    })
  }

  const submit = async () => {
    if (order.length < 2) return
    setBusy(true)
    try {
      await mergeDocuments(order, outputName)
      onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title="PDFs zusammenführen" onClose={onClose}>
      <p className="mb-2 text-xs text-[var(--color-text-muted)]">Reihenfolge per Drag &amp; Drop anpassen.</p>
      <div className="mb-3 max-h-64 overflow-y-auto">
        {order.map((id, i) => (
          <div
            key={id}
            draggable
            onDragStart={() => (dragIndex.current = i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragIndex.current != null) move(dragIndex.current, i)
              dragIndex.current = null
            }}
            className="mb-1 flex items-center gap-2 rounded border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-2 text-sm"
          >
            <GripVertical size={14} className="cursor-grab text-[var(--color-text-muted)]" />
            <span className="flex-1 truncate">{byId(id).fileName}</span>
            <span className="text-xs text-[var(--color-text-muted)]">{byId(id).numPages} Seiten</span>
          </div>
        ))}
      </div>
      <label className="mb-3 flex flex-col gap-1 text-xs">
        <span className="text-[var(--color-text-muted)]">Ausgabedatei</span>
        <input value={outputName} onChange={(e) => setOutputName(e.target.value)} className="rounded border border-[var(--color-border)] bg-transparent p-1.5" />
      </label>
      <div className="flex justify-end">
        <button
          disabled={busy || order.length < 2}
          onClick={submit}
          className="rounded bg-[var(--color-accent)] px-4 py-2 text-sm text-[var(--color-accent-contrast)] disabled:opacity-50"
        >
          {busy ? 'Führe zusammen…' : `${order.length} PDFs zusammenführen`}
        </button>
      </div>
    </Modal>
  )
}
