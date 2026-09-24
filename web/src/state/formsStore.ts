import { create } from 'zustand'
import type { FormField } from '@/types/form'

/** See EMPTY_ANNOTATIONS in annotationsStore.ts for why this exists. */
export const EMPTY_FIELDS: FormField[] = []

interface FormsState {
  byDocument: Record<string, FormField[]>
  selectedFieldId: string | null

  getFields: (documentId: string) => FormField[]
  addField: (documentId: string, field: FormField) => void
  removeField: (documentId: string, id: string) => void
  updateField: (documentId: string, id: string, patch: Partial<FormField>) => void
  setSelected: (id: string | null) => void
  clearDocument: (documentId: string) => void
  replaceAll: (documentId: string, fields: FormField[]) => void
}

export const useFormsStore = create<FormsState>((set, get) => ({
  byDocument: {},
  selectedFieldId: null,

  getFields: (documentId) => get().byDocument[documentId] ?? EMPTY_FIELDS,

  addField: (documentId, field) =>
    set((s) => ({
      byDocument: { ...s.byDocument, [documentId]: [...(s.byDocument[documentId] ?? []), field] },
    })),

  removeField: (documentId, id) =>
    set((s) => ({
      byDocument: {
        ...s.byDocument,
        [documentId]: (s.byDocument[documentId] ?? []).filter((f) => f.id !== id),
      },
    })),

  updateField: (documentId, id, patch) =>
    set((s) => ({
      byDocument: {
        ...s.byDocument,
        [documentId]: (s.byDocument[documentId] ?? []).map((f) => (f.id === id ? { ...f, ...patch } : f)),
      },
    })),

  setSelected: (id) => set({ selectedFieldId: id }),

  clearDocument: (documentId) =>
    set((s) => {
      const rest = { ...s.byDocument }
      delete rest[documentId]
      return { byDocument: rest }
    }),

  replaceAll: (documentId, fields) => set((s) => ({ byDocument: { ...s.byDocument, [documentId]: fields } })),
}))
