import { useState } from 'react'
import Modal from '@/components/common/Modal'
import { createBlankDocument, createDocumentFromText, createDocumentFromImages, type PageSetup, type PageSizeName } from '@/pdf/createDocument'

interface NewDocumentDialogProps {
  onClose: () => void
}

export default function NewDocumentDialog({ onClose }: NewDocumentDialogProps) {
  const [tab, setTab] = useState<'blank' | 'text' | 'images'>('blank')
  const [size, setSize] = useState<PageSizeName>('A4')
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait')
  const [customW, setCustomW] = useState(595)
  const [customH, setCustomH] = useState(842)
  const [margin, setMargin] = useState(56)
  const [header, setHeader] = useState('')
  const [footer, setFooter] = useState('')
  const [pageNumbers, setPageNumbers] = useState(false)
  const [numPages, setNumPages] = useState(1)
  const [text, setText] = useState('')
  const [images, setImages] = useState<File[]>([])
  const [busy, setBusy] = useState(false)

  const setup: PageSetup = {
    size,
    customWidthPt: customW,
    customHeightPt: customH,
    orientation,
    marginPt: margin,
    header: header || undefined,
    footer: footer || undefined,
    pageNumbers,
  }

  const submit = async () => {
    setBusy(true)
    try {
      if (tab === 'blank') await createBlankDocument('Neues Dokument.pdf', setup, numPages)
      else if (tab === 'text') await createDocumentFromText('Text.pdf', text, setup)
      else if (tab === 'images') await createDocumentFromImages('Bilder.pdf', images, setup)
      onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title="Neues PDF erstellen" onClose={onClose} width={560}>
      <div className="mb-3 flex gap-1 border-b border-[var(--color-border)]">
        {(['blank', 'text', 'images'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3 py-2 text-sm ${tab === t ? 'border-b-2 border-[var(--color-accent)] text-[var(--color-accent)]' : 'text-[var(--color-text-muted)]'}`}
          >
            {t === 'blank' ? 'Leeres PDF' : t === 'text' ? 'Aus Text' : 'Aus Bildern'}
          </button>
        ))}
      </div>

      <div className="mb-3 grid grid-cols-2 gap-3 text-xs">
        <label className="flex flex-col gap-1">
          <span className="text-[var(--color-text-muted)]">Seitenformat</span>
          <select value={size} onChange={(e) => setSize(e.target.value as PageSizeName)} className="rounded border border-[var(--color-border)] bg-transparent p-1.5">
            {['A4', 'A3', 'Letter', 'Custom'].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[var(--color-text-muted)]">Ausrichtung</span>
          <select value={orientation} onChange={(e) => setOrientation(e.target.value as 'portrait' | 'landscape')} className="rounded border border-[var(--color-border)] bg-transparent p-1.5">
            <option value="portrait">Hochformat</option>
            <option value="landscape">Querformat</option>
          </select>
        </label>
        {size === 'Custom' && (
          <>
            <label className="flex flex-col gap-1">
              <span className="text-[var(--color-text-muted)]">Breite (pt)</span>
              <input type="number" value={customW} onChange={(e) => setCustomW(Number(e.target.value))} className="rounded border border-[var(--color-border)] bg-transparent p-1.5" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[var(--color-text-muted)]">Höhe (pt)</span>
              <input type="number" value={customH} onChange={(e) => setCustomH(Number(e.target.value))} className="rounded border border-[var(--color-border)] bg-transparent p-1.5" />
            </label>
          </>
        )}
        <label className="flex flex-col gap-1">
          <span className="text-[var(--color-text-muted)]">Rand (pt)</span>
          <input type="number" value={margin} onChange={(e) => setMargin(Number(e.target.value))} className="rounded border border-[var(--color-border)] bg-transparent p-1.5" />
        </label>
        {tab === 'blank' && (
          <label className="flex flex-col gap-1">
            <span className="text-[var(--color-text-muted)]">Seitenanzahl</span>
            <input type="number" min={1} max={200} value={numPages} onChange={(e) => setNumPages(Number(e.target.value))} className="rounded border border-[var(--color-border)] bg-transparent p-1.5" />
          </label>
        )}
        <label className="flex flex-col gap-1">
          <span className="text-[var(--color-text-muted)]">Kopfzeile</span>
          <input value={header} onChange={(e) => setHeader(e.target.value)} className="rounded border border-[var(--color-border)] bg-transparent p-1.5" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[var(--color-text-muted)]">Fußzeile</span>
          <input value={footer} onChange={(e) => setFooter(e.target.value)} className="rounded border border-[var(--color-border)] bg-transparent p-1.5" />
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={pageNumbers} onChange={(e) => setPageNumbers(e.target.checked)} />
          <span>Seitenzahlen einfügen</span>
        </label>
      </div>

      {tab === 'text' && (
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={8}
          placeholder="Text eingeben oder einfügen…"
          className="mb-3 w-full rounded border border-[var(--color-border)] bg-transparent p-2 text-sm"
        />
      )}

      {tab === 'images' && (
        <input
          type="file"
          accept="image/png,image/jpeg"
          multiple
          onChange={(e) => setImages(Array.from(e.target.files ?? []))}
          className="mb-3 w-full text-sm"
        />
      )}

      <div className="flex justify-end">
        <button
          disabled={busy || (tab === 'text' && !text.trim()) || (tab === 'images' && images.length === 0)}
          onClick={submit}
          className="rounded bg-[var(--color-accent)] px-4 py-2 text-sm text-[var(--color-accent-contrast)] disabled:opacity-50"
        >
          {busy ? 'Erstelle…' : 'Erstellen'}
        </button>
      </div>
    </Modal>
  )
}
