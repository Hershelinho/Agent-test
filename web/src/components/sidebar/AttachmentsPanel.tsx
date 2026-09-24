import { useEffect, useRef, useState, useCallback } from 'react'
import { Paperclip, Download, Trash2, Plus } from 'lucide-react'
import { useDocumentsStore } from '@/state/documentsStore'
import { listEmbeddedFiles, addEmbeddedFile, extractEmbeddedFile, deleteEmbeddedFile, type EmbeddedFileEntry } from '@/pdf/attachments'

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(1)} MB`
}

export default function AttachmentsPanel() {
  const doc = useDocumentsStore((s) => s.documents.find((d) => d.id === s.activeDocumentId))
  const [files, setFiles] = useState<EmbeddedFileEntry[]>([])
  const inputRef = useRef<HTMLInputElement>(null)

  const refresh = useCallback(() => {
    if (!doc) return
    listEmbeddedFiles(doc.id).then(setFiles)
  }, [doc])

  useEffect(() => {
    refresh()
  }, [refresh, doc?.workingBytes])

  if (!doc) return <div className="p-4 text-xs text-[var(--color-text-muted)]">Kein Dokument geöffnet.</div>

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-[var(--color-border)] px-2 py-1.5">
        <span className="text-xs font-medium text-[var(--color-text-muted)]">Eingebettete Dateien</span>
        <button onClick={() => inputRef.current?.click()} title="Datei einbetten" className="rounded p-1 hover:bg-[var(--color-surface-alt)]">
          <Plus size={14} />
        </button>
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          onChange={async (e) => {
            const file = e.target.files?.[0]
            if (file) {
              await addEmbeddedFile(doc.id, file)
              refresh()
            }
            e.target.value = ''
          }}
        />
      </div>
      <div className="scrollbar-thin flex-1 overflow-y-auto p-2">
        {files.length === 0 && <div className="p-2 text-xs text-[var(--color-text-muted)]">Keine eingebetteten Dateien.</div>}
        {files.map((f) => (
          <div key={f.name} className="mb-1 flex items-center gap-2 rounded border border-[var(--color-border)] p-2 text-xs">
            <Paperclip size={13} className="shrink-0" />
            <div className="flex-1 truncate" title={f.name}>
              {f.name}
              <div className="text-[10px] text-[var(--color-text-muted)]">{formatBytes(f.sizeBytes)}</div>
            </div>
            <button onClick={() => extractEmbeddedFile(doc.id, f.name)} title="Extrahieren" className="rounded p-1 hover:bg-black/10">
              <Download size={13} />
            </button>
            <button
              onClick={async () => {
                await deleteEmbeddedFile(doc.id, f.name)
                refresh()
              }}
              title="Löschen"
              className="rounded p-1 hover:bg-black/10"
            >
              <Trash2 size={13} />
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
