import { useState } from 'react'
import Modal from '@/components/common/Modal'
import { createDocumentFromImages, type PageSetup } from '@/pdf/createDocument'

type Kind = 'docx' | 'xlsx' | 'markdown' | 'html' | 'images'

const KINDS: Array<{ id: Kind; label: string; accept: string }> = [
  { id: 'docx', label: 'Word-Dokument (.docx)', accept: '.docx' },
  { id: 'xlsx', label: 'Excel-Tabelle (.xlsx)', accept: '.xlsx' },
  { id: 'markdown', label: 'Markdown-Datei (.md)', accept: '.md,.markdown,text/markdown' },
  { id: 'html', label: 'HTML-Datei (.html)', accept: '.html,.htm' },
  { id: 'images', label: 'Bilder (mehrere PNG/JPG)', accept: 'image/png,image/jpeg' },
]

const DEFAULT_SETUP: PageSetup = { size: 'A4', orientation: 'portrait', marginPt: 40, pageNumbers: false }

export default function ConvertImportDialog({ onClose }: { onClose: () => void }) {
  const [kind, setKind] = useState<Kind>('docx')
  const [files, setFiles] = useState<File[]>([])
  const [busy, setBusy] = useState(false)

  const run = async () => {
    if (files.length === 0) return
    setBusy(true)
    try {
      const file = files[0]
      const base = file.name.replace(/\.[^.]+$/, '') + '.pdf'
      if (kind === 'docx') await (await import('@/conversion/docxToPdf')).convertDocxToPdf(base, file)
      else if (kind === 'xlsx') await (await import('@/conversion/xlsxToPdf')).convertXlsxToPdf(base, file)
      else if (kind === 'markdown') await (await import('@/conversion/markdownToPdf')).convertMarkdownToPdf(base, await file.text())
      else if (kind === 'html') await (await import('@/conversion/htmlToPdf')).convertHtmlToPdf(await file.text(), base)
      else if (kind === 'images') await createDocumentFromImages(base, files, DEFAULT_SETUP)
      onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title="Datei zu PDF konvertieren" onClose={onClose}>
      <div className="mb-4 flex flex-col gap-2">
        {KINDS.map((k) => (
          <label key={k.id} className="flex items-center gap-2 rounded border border-[var(--color-border)] p-2 text-sm">
            <input
              type="radio"
              checked={kind === k.id}
              onChange={() => {
                setKind(k.id)
                setFiles([])
              }}
            />
            {k.label}
          </label>
        ))}
      </div>
      <input
        key={kind}
        type="file"
        accept={KINDS.find((k) => k.id === kind)!.accept}
        multiple={kind === 'images'}
        onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
        className="mb-4 w-full text-sm"
      />
      <div className="flex justify-end">
        <button disabled={busy || files.length === 0} onClick={run} className="rounded bg-[var(--color-accent)] px-4 py-2 text-sm text-[var(--color-accent-contrast)] disabled:opacity-50">
          {busy ? 'Konvertiere…' : 'In PDF umwandeln'}
        </button>
      </div>
    </Modal>
  )
}
