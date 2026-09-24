import { useEffect } from 'react'
import { useDocumentsStore } from '@/state/documentsStore'
import { useUiStore } from '@/state/uiStore'
import { useAnnotationsStore } from '@/state/annotationsStore'
import { historyManager } from '@/history/historyManager'
import { openPdfFilePicker } from '@/pdf/openFile'
import { saveDocument, saveDocumentAs } from '@/pdf/saveDocument'
import { runRemoveAnnotation } from '@/annotations/commands'
import { useDialogStore } from '@/state/dialogStore'

function isEditableTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable
}

export function useKeyboardShortcuts() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey
      const doc = useDocumentsStore.getState().getActiveDocument()

      if (mod && e.key.toLowerCase() === 'o') {
        e.preventDefault()
        openPdfFilePicker()
        return
      }
      if (mod && e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault()
        if (doc) {
          const name = prompt('Dateiname', doc.fileName) ?? doc.fileName
          saveDocumentAs(doc.id, name)
        }
        return
      }
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault()
        if (doc) saveDocument(doc.id)
        return
      }
      if (mod && e.key.toLowerCase() === 'p') {
        e.preventDefault()
        if (doc) window.print()
        return
      }
      if (mod && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        useUiStore.getState().setSearchOpen(true)
        return
      }
      if (mod && e.shiftKey && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (doc) historyManager.get(doc.id).redo()
        return
      }
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (doc) historyManager.get(doc.id).undo()
        return
      }
      if (mod && e.key.toLowerCase() === 'a' && !isEditableTarget(e.target)) {
        e.preventDefault()
        return
      }
      if ((mod && e.key === '+') || (mod && e.key === '=')) {
        e.preventDefault()
        useUiStore.getState().zoomIn()
        return
      }
      if (mod && e.key === '-') {
        e.preventDefault()
        useUiStore.getState().zoomOut()
        return
      }
      if (e.key === 'Escape') {
        useUiStore.getState().setSearchOpen(false)
        useUiStore.getState().setCommandPaletteOpen(false)
        useDialogStore.getState().setOpen(null)
        useUiStore.getState().setActiveTool('select')
        return
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && !isEditableTarget(e.target)) {
        const selectedId = useAnnotationsStore.getState().selectedId
        if (selectedId && doc) {
          const annotation = useAnnotationsStore.getState().byDocument[doc.id]?.find((a) => a.id === selectedId)
          if (annotation) {
            e.preventDefault()
            runRemoveAnnotation(doc.id, annotation)
          }
        }
        return
      }
      if (!isEditableTarget(e.target) && doc) {
        const ui = useUiStore.getState()
        if (e.key === 'ArrowRight' || e.key === 'PageDown') {
          ui.goToPage(Math.min(doc.numPages, ui.currentPage + 1))
        } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
          ui.goToPage(Math.max(1, ui.currentPage - 1))
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
