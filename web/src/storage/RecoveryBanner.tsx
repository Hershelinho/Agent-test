import { useEffect, useState } from 'react'
import { History, X } from 'lucide-react'
import { localDb } from './sqlite'
import { useDocumentsStore } from '@/state/documentsStore'

interface Snapshot {
  documentId: string
  fileName: string
  bytes: Uint8Array
  savedAt: number
}

/** Shown once at startup if crash-recovery autosave snapshots exist from a previous session (§22). */
export default function RecoveryBanner() {
  const [snapshots, setSnapshots] = useState<Snapshot[]>([])
  const openBytes = useDocumentsStore((s) => s.openBytes)

  useEffect(() => {
    localDb.init().then(() => setSnapshots(localDb.getAutosaveSnapshots()))
  }, [])

  if (snapshots.length === 0) return null

  const restore = async (s: Snapshot) => {
    await openBytes(s.fileName, s.bytes)
    localDb.clearAutosaveSnapshot(s.documentId)
    setSnapshots((prev) => prev.filter((x) => x.documentId !== s.documentId))
  }

  const discard = (s: Snapshot) => {
    localDb.clearAutosaveSnapshot(s.documentId)
    setSnapshots((prev) => prev.filter((x) => x.documentId !== s.documentId))
  }

  return (
    <div className="flex flex-col gap-1 border-b border-amber-400/40 bg-amber-400/10 px-3 py-1.5 text-xs text-amber-800">
      {snapshots.map((s) => (
        <div key={s.documentId} className="flex items-center gap-2">
          <History size={13} />
          <span>
            Wiederhergestelltes Dokument gefunden: <strong>{s.fileName}</strong> (automatisch gespeichert am{' '}
            {new Date(s.savedAt).toLocaleString()})
          </span>
          <button onClick={() => restore(s)} className="rounded bg-amber-600 px-2 py-0.5 text-white">
            Wiederherstellen
          </button>
          <button onClick={() => discard(s)} className="ml-auto rounded p-0.5 hover:bg-black/10">
            <X size={13} />
          </button>
        </div>
      ))}
    </div>
  )
}
