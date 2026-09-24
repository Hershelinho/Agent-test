import type { Command } from '@/history/Command'
import { historyManager } from '@/history/historyManager'
import { useFormsStore } from '@/state/formsStore'
import { useDocumentsStore } from '@/state/documentsStore'
import type { FormField } from '@/types/form'

function markDirty(documentId: string) {
  useDocumentsStore.getState().updateDocument(documentId, { isDirty: true })
}

export function runAddField(documentId: string, field: FormField) {
  const store = useFormsStore.getState()
  const cmd: Command = {
    label: `Add ${field.type} field`,
    do: () => {
      store.addField(documentId, field)
      markDirty(documentId)
    },
    undo: () => {
      store.removeField(documentId, field.id)
      markDirty(documentId)
    },
  }
  historyManager.get(documentId).execute(cmd)
}

export function runRemoveField(documentId: string, field: FormField) {
  const store = useFormsStore.getState()
  const cmd: Command = {
    label: `Delete ${field.type} field`,
    do: () => {
      store.removeField(documentId, field.id)
      markDirty(documentId)
    },
    undo: () => {
      store.addField(documentId, field)
      markDirty(documentId)
    },
  }
  historyManager.get(documentId).execute(cmd)
}

export function runUpdateField(documentId: string, before: FormField, patch: Partial<FormField>, label = 'Edit field') {
  const store = useFormsStore.getState()
  const cmd: Command = {
    label,
    do: () => {
      store.updateField(documentId, before.id, patch)
      markDirty(documentId)
    },
    undo: () => {
      store.updateField(documentId, before.id, before)
      markDirty(documentId)
    },
  }
  historyManager.get(documentId).execute(cmd)
}
