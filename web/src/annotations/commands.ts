import type { Command } from '@/history/Command'
import { historyManager } from '@/history/historyManager'
import { useAnnotationsStore } from '@/state/annotationsStore'
import { useDocumentsStore } from '@/state/documentsStore'
import type { Annotation } from '@/types/annotation'

function markDirty(documentId: string) {
  useDocumentsStore.getState().updateDocument(documentId, { isDirty: true })
}

export function addAnnotationCommand(documentId: string, annotation: Annotation): Command {
  const store = useAnnotationsStore.getState()
  return {
    label: `Add ${annotation.type}`,
    do: () => {
      store.addAnnotation(documentId, annotation)
      markDirty(documentId)
    },
    undo: () => {
      store.removeAnnotation(documentId, annotation.id)
      markDirty(documentId)
    },
  }
}

export function removeAnnotationCommand(documentId: string, annotation: Annotation): Command {
  const store = useAnnotationsStore.getState()
  return {
    label: `Delete ${annotation.type}`,
    do: () => {
      store.removeAnnotation(documentId, annotation.id)
      markDirty(documentId)
    },
    undo: () => {
      store.addAnnotation(documentId, annotation)
      markDirty(documentId)
    },
  }
}

export function updateAnnotationCommand(
  documentId: string,
  id: string,
  before: Partial<Annotation>,
  after: Partial<Annotation>,
  label = 'Edit annotation',
): Command {
  const store = useAnnotationsStore.getState()
  return {
    label,
    do: () => {
      store.updateAnnotation(documentId, id, after)
      markDirty(documentId)
    },
    undo: () => {
      store.updateAnnotation(documentId, id, before)
      markDirty(documentId)
    },
    mergeWith(next) {
      // allow rapid consecutive drags/resizes of the same field to collapse into one undo step
      const n = next as unknown as { __annotationId?: string; __after?: Partial<Annotation> }
      if (n.__annotationId === id) {
        return updateAnnotationCommand(documentId, id, before, n.__after ?? after, label)
      }
      return null
    },
  }
}

export function runAddAnnotation(documentId: string, annotation: Annotation) {
  historyManager.get(documentId).execute(addAnnotationCommand(documentId, annotation))
}

export function runRemoveAnnotation(documentId: string, annotation: Annotation) {
  historyManager.get(documentId).execute(removeAnnotationCommand(documentId, annotation))
}

export function runUpdateAnnotation(
  documentId: string,
  before: Annotation,
  patch: Partial<Annotation>,
  label?: string,
) {
  const cmd = updateAnnotationCommand(documentId, before.id, before, patch, label)
  ;(cmd as unknown as { __annotationId: string; __after: Partial<Annotation> }).__annotationId = before.id
  ;(cmd as unknown as { __annotationId: string; __after: Partial<Annotation> }).__after = patch
  historyManager.get(documentId).execute(cmd)
}
