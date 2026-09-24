import { create } from 'zustand'
import type { OpenDocument } from '@/types/document'
import { loadPdfDocument } from '@/pdf/loadDocument'
import { proxyRegistry } from '@/pdf/proxyRegistry'
import { pdfjsLib } from '@/pdf/pdfjs'
import { historyManager } from '@/history/historyManager'
import { localDb } from '@/storage/sqlite'
import { useAnnotationsStore } from './annotationsStore'
import { useFormsStore } from './formsStore'

interface DocumentsState {
  documents: OpenDocument[]
  activeDocumentId: string | null

  openFile: (file: File) => Promise<string>
  openBytes: (fileName: string, bytes: Uint8Array, fileHandle?: FileSystemFileHandle) => Promise<string>
  closeDocument: (id: string) => void
  setActiveDocument: (id: string) => void
  getActiveDocument: () => OpenDocument | undefined
  updateDocument: (id: string, patch: Partial<OpenDocument>) => void
  /** replace working bytes after a pdf-lib mutation and refresh derived state (pages, outline) */
  applyMutation: (id: string, newBytes: Uint8Array, opts?: { markDirty?: boolean }) => Promise<void>
  markSaved: (id: string, bytes: Uint8Array) => void
}

export const useDocumentsStore = create<DocumentsState>((set, get) => ({
  documents: [],
  activeDocumentId: null,

  openFile: async (file) => {
    const bytes = new Uint8Array(await file.arrayBuffer())
    return get().openBytes(file.name, bytes)
  },

  openBytes: async (fileName, bytes, fileHandle) => {
    const { meta, proxy } = await loadPdfDocument(fileName, bytes, fileHandle)
    proxyRegistry.set(meta.id, proxy)
    set((s) => ({ documents: [...s.documents, meta], activeDocumentId: meta.id }))
    localDb.addRecentFile({
      id: meta.id,
      fileName: meta.fileName,
      sizeBytes: meta.fileSizeBytes,
      hadFileHandle: Boolean(fileHandle),
    })
    return meta.id
  },

  closeDocument: (id) => {
    void proxyRegistry.remove(id)
    historyManager.dispose(id)
    useAnnotationsStore.getState().clearDocument(id)
    useFormsStore.getState().clearDocument(id)
    localDb.clearAutosaveSnapshot(id)
    set((s) => {
      const documents = s.documents.filter((d) => d.id !== id)
      let activeDocumentId = s.activeDocumentId
      if (activeDocumentId === id) {
        activeDocumentId = documents.length > 0 ? documents[documents.length - 1].id : null
      }
      return { documents, activeDocumentId }
    })
  },

  setActiveDocument: (id) => set({ activeDocumentId: id }),

  getActiveDocument: () => {
    const s = get()
    return s.documents.find((d) => d.id === s.activeDocumentId)
  },

  updateDocument: (id, patch) => {
    set((s) => ({
      documents: s.documents.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    }))
  },

  applyMutation: async (id, newBytes, opts) => {
    const proxy = await pdfjsLib.getDocument({ data: newBytes.slice() }).promise
    await proxyRegistry.replace(id, proxy)

    const pages: OpenDocument['pages'] = []
    for (let i = 1; i <= proxy.numPages; i++) {
      const page = await proxy.getPage(i)
      const viewport = page.getViewport({ scale: 1 })
      pages.push({
        index: i,
        size: { widthPt: viewport.width, heightPt: viewport.height },
        rotationDeg: (page.rotate % 360) as 0 | 90 | 180 | 270,
      })
    }

    set((s) => ({
      documents: s.documents.map((d) =>
        d.id === id
          ? {
              ...d,
              workingBytes: newBytes,
              numPages: proxy.numPages,
              pages,
              isDirty: opts?.markDirty ?? true,
            }
          : d,
      ),
    }))
  },

  markSaved: (id, bytes) => {
    set((s) => ({
      documents: s.documents.map((d) =>
        d.id === id ? { ...d, originalBytes: bytes, workingBytes: bytes, isDirty: false, lastSavedAt: Date.now() } : d,
      ),
    }))
    localDb.clearAutosaveSnapshot(id)
  },
}))
