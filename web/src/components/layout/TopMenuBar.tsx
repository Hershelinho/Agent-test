import { MenuRoot, MenuItem, MenuSeparator, MenuCheckboxItem } from './Menu'
import { useDocumentsStore } from '@/state/documentsStore'
import { useUiStore } from '@/state/uiStore'
import { useDialogStore } from '@/state/dialogStore'
import { useAnnotationsStore, EMPTY_ANNOTATIONS } from '@/state/annotationsStore'
import { runRemoveAnnotation } from '@/annotations/commands'
import { historyManager } from '@/history/historyManager'
import { openPdfFilePicker } from '@/pdf/openFile'
import { saveDocument, saveDocumentAs } from '@/pdf/saveDocument'
import { insertBlankPage } from '@/pdf/pageOps'
import { pickAndInsertImage } from '@/annotations/insertImage'

export default function TopMenuBar() {
  const doc = useDocumentsStore((s) => s.documents.find((d) => d.id === s.activeDocumentId))
  const documents = useDocumentsStore((s) => s.documents)
  const closeDocument = useDocumentsStore((s) => s.closeDocument)
  const setOpenDialog = useDialogStore((s) => s.setOpen)
  const currentPage = useUiStore((s) => s.currentPage)
  const theme = useUiStore((s) => s.theme)
  const toggleTheme = useUiStore((s) => s.toggleTheme)
  const zoomIn = useUiStore((s) => s.zoomIn)
  const zoomOut = useUiStore((s) => s.zoomOut)
  const setZoomMode = useUiStore((s) => s.setZoomMode)
  const setFullscreen = useUiStore((s) => s.setFullscreen)
  const isFullscreen = useUiStore((s) => s.isFullscreen)
  const setSearchOpen = useUiStore((s) => s.setSearchOpen)
  const leftPanel = useUiStore((s) => s.leftPanel)
  const setLeftPanel = useUiStore((s) => s.setLeftPanel)
  const rightPanel = useUiStore((s) => s.rightPanel)
  const setRightPanel = useUiStore((s) => s.setRightPanel)
  const setActiveTool = useUiStore((s) => s.setActiveTool)
  const rotateViewCW = useUiStore((s) => s.rotateViewCW)
  const rotateViewCCW = useUiStore((s) => s.rotateViewCCW)
  const selectedAnnotationId = useAnnotationsStore((s) => s.selectedId)
  const annotations = useAnnotationsStore((s) => (doc ? s.byDocument[doc.id] ?? EMPTY_ANNOTATIONS : EMPTY_ANNOTATIONS))
  const selectedAnnotation = annotations.find((a) => a.id === selectedAnnotationId)

  const stack = doc ? historyManager.get(doc.id) : null

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen()
      setFullscreen(true)
    } else {
      document.exitFullscreen()
      setFullscreen(false)
    }
  }

  return (
    <div className="flex h-9 shrink-0 items-center gap-0.5 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-sm">
      <span className="mr-2 select-none font-semibold text-[var(--color-accent)]">PDF Studio</span>

      <MenuRoot label="Datei">
        <MenuItem onClick={openPdfFilePicker} shortcut="Ctrl+O">
          Öffnen…
        </MenuItem>
        <MenuItem onClick={() => setOpenDialog('new-document')} shortcut="Ctrl+N">
          Neu…
        </MenuItem>
        <MenuSeparator />
        <MenuItem disabled={!doc} onClick={() => doc && saveDocument(doc.id)} shortcut="Ctrl+S">
          Speichern
        </MenuItem>
        <MenuItem
          disabled={!doc}
          onClick={() => {
            if (!doc) return
            const name = prompt('Dateiname', doc.fileName) ?? doc.fileName
            saveDocumentAs(doc.id, name)
          }}
          shortcut="Ctrl+Shift+S"
        >
          Speichern unter…
        </MenuItem>
        <MenuSeparator />
        <MenuItem disabled={documents.length < 2} onClick={() => setOpenDialog('merge')}>
          Zusammenführen…
        </MenuItem>
        <MenuItem disabled={!doc} onClick={() => setOpenDialog('split')}>
          Aufteilen…
        </MenuItem>
        <MenuSeparator />
        <MenuItem disabled={!doc} onClick={() => window.print()} shortcut="Ctrl+P">
          Drucken…
        </MenuItem>
        <MenuItem disabled={!doc} onClick={() => doc && closeDocument(doc.id)}>
          Schließen
        </MenuItem>
      </MenuRoot>

      <MenuRoot label="Bearbeiten">
        <MenuItem disabled={!stack?.canUndo()} onClick={() => stack?.undo()} shortcut="Ctrl+Z">
          Rückgängig {stack?.peekUndoLabel() ? `(${stack.peekUndoLabel()})` : ''}
        </MenuItem>
        <MenuItem disabled={!stack?.canRedo()} onClick={() => stack?.redo()} shortcut="Ctrl+Shift+Z">
          Wiederholen
        </MenuItem>
        <MenuSeparator />
        <MenuItem disabled={!selectedAnnotation} onClick={() => doc && selectedAnnotation && runRemoveAnnotation(doc.id, selectedAnnotation)} shortcut="Entf">
          Auswahl löschen
        </MenuItem>
        <MenuItem disabled={!doc} onClick={() => setSearchOpen(true)} shortcut="Ctrl+F">
          Suchen &amp; Ersetzen…
        </MenuItem>
      </MenuRoot>

      <MenuRoot label="Ansicht">
        <MenuItem onClick={zoomIn} shortcut="Ctrl++">
          Vergrößern
        </MenuItem>
        <MenuItem onClick={zoomOut} shortcut="Ctrl+-">
          Verkleinern
        </MenuItem>
        <MenuItem onClick={() => setZoomMode('fit-width')}>An Breite anpassen</MenuItem>
        <MenuItem onClick={() => setZoomMode('fit-page')}>Ganze Seite</MenuItem>
        <MenuSeparator />
        <MenuItem onClick={rotateViewCW}>Ansicht drehen (im Uhrzeigersinn)</MenuItem>
        <MenuItem onClick={rotateViewCCW}>Ansicht drehen (gegen Uhrzeigersinn)</MenuItem>
        <MenuSeparator />
        <MenuCheckboxItem checked={leftPanel === 'thumbnails'} onClick={() => setLeftPanel(leftPanel === 'thumbnails' ? null : 'thumbnails')}>
          Miniaturansichten
        </MenuCheckboxItem>
        <MenuCheckboxItem checked={leftPanel === 'bookmarks'} onClick={() => setLeftPanel(leftPanel === 'bookmarks' ? null : 'bookmarks')}>
          Lesezeichen
        </MenuCheckboxItem>
        <MenuCheckboxItem checked={rightPanel === 'properties'} onClick={() => setRightPanel(rightPanel === 'properties' ? null : 'properties')}>
          Eigenschaften
        </MenuCheckboxItem>
        <MenuCheckboxItem checked={rightPanel === 'info'} onClick={() => setRightPanel(rightPanel === 'info' ? null : 'info')}>
          Dokumentinformationen
        </MenuCheckboxItem>
        <MenuSeparator />
        <MenuCheckboxItem checked={theme === 'dark'} onClick={toggleTheme}>
          Dunkles Design
        </MenuCheckboxItem>
        <MenuCheckboxItem checked={isFullscreen} onClick={toggleFullscreen}>
          Vollbild
        </MenuCheckboxItem>
      </MenuRoot>

      <MenuRoot label="Einfügen">
        <MenuItem disabled={!doc} onClick={() => doc && insertBlankPage(doc.id, currentPage)}>
          Leere Seite
        </MenuItem>
        <MenuItem disabled={!doc} onClick={() => setActiveTool('add-text')}>
          Textfeld
        </MenuItem>
        <MenuItem disabled={!doc} onClick={() => doc && pickAndInsertImage(doc.id, currentPage - 1)}>
          Bild
        </MenuItem>
        <MenuItem disabled={!doc} onClick={() => setActiveTool('shape-rect')}>
          Form
        </MenuItem>
        <MenuItem disabled={!doc} onClick={() => setActiveTool('sign')}>
          Signatur
        </MenuItem>
      </MenuRoot>

      <MenuRoot label="Werkzeuge">
        <MenuItem disabled={!doc} onClick={() => setOpenDialog('ocr')}>
          Texterkennung (OCR)…
        </MenuItem>
        <MenuItem disabled={!doc} onClick={() => setOpenDialog('compress')}>
          Komprimieren…
        </MenuItem>
        <MenuItem disabled={!doc} onClick={() => setOpenDialog('protect')}>
          Schützen / Verschlüsseln…
        </MenuItem>
        <MenuItem disabled={!doc} onClick={() => setOpenDialog('convert-export')}>
          Konvertieren (Export)…
        </MenuItem>
        <MenuItem onClick={() => setOpenDialog('convert-import')}>Konvertieren (Import)…</MenuItem>
        <MenuSeparator />
        <MenuItem disabled={!doc} onClick={() => setRightPanel('ai')}>
          AI-Assistent
        </MenuItem>
      </MenuRoot>

      <MenuRoot label="Hilfe">
        <MenuItem onClick={() => setOpenDialog('about')}>Über PDF Studio</MenuItem>
        <MenuItem
          onClick={() =>
            window.alert(
              'Tastenkürzel:\nCtrl+O Öffnen · Ctrl+S Speichern · Ctrl+Shift+S Speichern unter\nCtrl+Z/Shift+Z Rückgängig/Wiederholen · Ctrl+F Suchen · Ctrl+P Drucken\nCtrl+A Alles auswählen · Entf Löschen · Esc Abbrechen · +/- Zoom · Pfeiltasten Navigation',
            )
          }
        >
          Tastenkürzel
        </MenuItem>
      </MenuRoot>
    </div>
  )
}
