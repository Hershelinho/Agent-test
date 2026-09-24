import { useCallback, useEffect, useState } from 'react'
import TopMenuBar from './TopMenuBar'
import MainToolbar from '@/components/toolbar/MainToolbar'
import DocumentTabs from '@/components/viewer/DocumentTabs'
import PdfViewer from '@/components/viewer/PdfViewer'
import LeftSidebar from '@/components/sidebar/LeftSidebar'
import RightSidebar from '@/components/sidebar/RightSidebar'
import StatusBar from './StatusBar'
import SearchBar from '@/components/dialogs/SearchBar'
import NewDocumentDialog from '@/components/dialogs/NewDocumentDialog'
import MergeDialog from '@/components/dialogs/MergeDialog'
import SplitDialog from '@/components/dialogs/SplitDialog'
import CompressDialog from '@/components/dialogs/CompressDialog'
import ProtectDialog from '@/components/dialogs/ProtectDialog'
import OcrDialog from '@/components/dialogs/OcrDialog'
import ConvertExportDialog from '@/components/dialogs/ConvertExportDialog'
import ConvertImportDialog from '@/components/dialogs/ConvertImportDialog'
import AboutDialog from '@/components/dialogs/AboutDialog'
import SignatureDialog from '@/signatures/SignatureDialog'
import { useDialogStore } from '@/state/dialogStore'
import { useDocumentsStore } from '@/state/documentsStore'
import { useUiStore } from '@/state/uiStore'
import { openDroppedFiles, openPdfFilePicker } from '@/pdf/openFile'
import { useKeyboardShortcuts } from '@/utils/useKeyboardShortcuts'
import { useAutosave } from '@/storage/useAutosave'
import RecoveryBanner from '@/storage/RecoveryBanner'
import { FileUp, ShieldAlert } from 'lucide-react'

export default function AppShell() {
  const documents = useDocumentsStore((s) => s.documents)
  const activeDoc = useDocumentsStore((s) => s.documents.find((d) => d.id === s.activeDocumentId))
  const theme = useUiStore((s) => s.theme)
  const openDialog = useDialogStore((s) => s.open)
  const setOpenDialog = useDialogStore((s) => s.setOpen)
  const [dragOver, setDragOver] = useState(false)

  useKeyboardShortcuts()
  useAutosave()

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    if (e.dataTransfer.files.length > 0) openDroppedFiles(e.dataTransfer.files)
  }, [])

  return (
    <div
      className="flex h-screen w-screen flex-col overflow-hidden bg-[var(--color-app-bg)] text-[var(--color-text)]"
      onDragOver={(e) => {
        e.preventDefault()
        setDragOver(true)
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={onDrop}
    >
      <TopMenuBar />
      <MainToolbar />
      <RecoveryBanner />
      <DocumentTabs />

      {activeDoc?.security.encrypted && (
        <div className="flex items-center gap-2 border-b border-amber-400/40 bg-amber-400/10 px-3 py-1 text-xs text-amber-700">
          <ShieldAlert size={13} />
          Dieses PDF ist verschlüsselt. Weitere Bearbeitung kann eingeschränkt sein – exportiere ggf. zuerst eine
          unverschlüsselte Kopie mit einem anderen Tool.
        </div>
      )}

      <div className="relative flex min-h-0 flex-1">
        <LeftSidebar />
        <div className="relative min-w-0 flex-1">
          <PdfViewer />
          <SearchBar />
        </div>
        <RightSidebar />
      </div>

      <StatusBar />

      {documents.length === 0 && (
        <button
          onClick={openPdfFilePicker}
          className="pointer-events-auto fixed bottom-0 left-0 right-0 top-24 flex flex-col items-center justify-center gap-3 text-[var(--color-text-muted)]"
        >
          <FileUp size={40} />
          <span className="text-sm">PDF hier ablegen oder klicken zum Öffnen</span>
        </button>
      )}

      {dragOver && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-accent)]/10">
          <div className="rounded-lg border-2 border-dashed border-[var(--color-accent)] bg-[var(--color-surface)] px-8 py-6 text-lg font-medium text-[var(--color-accent)]">
            PDF hier ablegen
          </div>
        </div>
      )}

      {openDialog === 'new-document' && <NewDocumentDialog onClose={() => setOpenDialog(null)} />}
      {openDialog === 'merge' && <MergeDialog onClose={() => setOpenDialog(null)} />}
      {openDialog === 'split' && activeDoc && <SplitDialog documentId={activeDoc.id} onClose={() => setOpenDialog(null)} />}
      {openDialog === 'compress' && activeDoc && <CompressDialog documentId={activeDoc.id} onClose={() => setOpenDialog(null)} />}
      {openDialog === 'protect' && activeDoc && <ProtectDialog documentId={activeDoc.id} onClose={() => setOpenDialog(null)} />}
      {openDialog === 'ocr' && activeDoc && <OcrDialog documentId={activeDoc.id} onClose={() => setOpenDialog(null)} />}
      {openDialog === 'convert-export' && activeDoc && <ConvertExportDialog documentId={activeDoc.id} onClose={() => setOpenDialog(null)} />}
      {openDialog === 'convert-import' && <ConvertImportDialog onClose={() => setOpenDialog(null)} />}
      {openDialog === 'about' && <AboutDialog onClose={() => setOpenDialog(null)} />}
      <SignatureDialog />
    </div>
  )
}
