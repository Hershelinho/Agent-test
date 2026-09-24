import type { PdfjsDocumentProxy } from './pdfjs'

/**
 * Live pdf.js document proxies keyed by our internal document id.
 * Kept outside zustand state on purpose: these are stateful worker-backed
 * objects, not plain data, and re-creating/serializing them on every
 * render would be wasteful and unsafe.
 */
const registry = new Map<string, PdfjsDocumentProxy>()

export const proxyRegistry = {
  set(documentId: string, proxy: PdfjsDocumentProxy) {
    registry.set(documentId, proxy)
  },
  get(documentId: string): PdfjsDocumentProxy | undefined {
    return registry.get(documentId)
  },
  async replace(documentId: string, proxy: PdfjsDocumentProxy) {
    const old = registry.get(documentId)
    registry.set(documentId, proxy)
    if (old && old !== proxy) {
      await old.loadingTask.destroy()
    }
  },
  async remove(documentId: string) {
    const old = registry.get(documentId)
    registry.delete(documentId)
    if (old) await old.loadingTask.destroy()
  },
}
