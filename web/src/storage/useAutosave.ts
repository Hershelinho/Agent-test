import { useEffect } from 'react'
import { useDocumentsStore } from '@/state/documentsStore'
import { localDb } from './sqlite'

const AUTOSAVE_INTERVAL_MS = 20_000

/** Periodically snapshots every dirty open document's working bytes for crash recovery (§22). */
export function useAutosave() {
  useEffect(() => {
    const interval = setInterval(() => {
      const { documents } = useDocumentsStore.getState()
      for (const doc of documents) {
        if (doc.isDirty) {
          localDb.saveAutosaveSnapshot(doc.id, doc.fileName, doc.workingBytes)
        }
      }
    }, AUTOSAVE_INTERVAL_MS)
    return () => clearInterval(interval)
  }, [])
}
