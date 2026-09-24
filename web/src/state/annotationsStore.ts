import { create } from 'zustand'
import type { Annotation } from '@/types/annotation'

/**
 * Stable "no annotations" reference. Selectors like
 * `s.byDocument[id] ?? []` would otherwise return a *new* array literal on
 * every call; since zustand/useSyncExternalStore compares snapshots by
 * reference, that constant "change" causes an infinite render loop. Reuse
 * this instead of writing `[]` in any selector that reads `byDocument`.
 */
export const EMPTY_ANNOTATIONS: Annotation[] = []

interface AnnotationsState {
  byDocument: Record<string, Annotation[]>
  selectedId: string | null

  getAnnotations: (documentId: string) => Annotation[]
  addAnnotation: (documentId: string, annotation: Annotation) => void
  removeAnnotation: (documentId: string, id: string) => void
  updateAnnotation: (documentId: string, id: string, patch: Partial<Annotation>) => void
  setSelected: (id: string | null) => void
  clearDocument: (documentId: string) => void
  replaceAll: (documentId: string, annotations: Annotation[]) => void
}

export const useAnnotationsStore = create<AnnotationsState>((set, get) => ({
  byDocument: {},
  selectedId: null,

  getAnnotations: (documentId) => get().byDocument[documentId] ?? EMPTY_ANNOTATIONS,

  addAnnotation: (documentId, annotation) =>
    set((s) => ({
      byDocument: {
        ...s.byDocument,
        [documentId]: [...(s.byDocument[documentId] ?? []), annotation],
      },
    })),

  removeAnnotation: (documentId, id) =>
    set((s) => ({
      byDocument: {
        ...s.byDocument,
        [documentId]: (s.byDocument[documentId] ?? []).filter((a) => a.id !== id),
      },
    })),

  updateAnnotation: (documentId, id, patch) =>
    set((s) => ({
      byDocument: {
        ...s.byDocument,
        [documentId]: (s.byDocument[documentId] ?? []).map((a) =>
          a.id === id ? ({ ...a, ...patch } as Annotation) : a,
        ),
      },
    })),

  setSelected: (id) => set({ selectedId: id }),

  clearDocument: (documentId) =>
    set((s) => {
      const rest = { ...s.byDocument }
      delete rest[documentId]
      return { byDocument: rest }
    }),

  replaceAll: (documentId, annotations) =>
    set((s) => ({ byDocument: { ...s.byDocument, [documentId]: annotations } })),
}))
