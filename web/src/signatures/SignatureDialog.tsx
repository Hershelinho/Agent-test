import { useRef, useState } from 'react'
import { useSignatureStore } from '@/state/signatureStore'
import { useUiStore } from '@/state/uiStore'
import SignaturePad, { type SignaturePadHandle } from './SignaturePad'
import Modal from '@/components/common/Modal'

const SCRIPT_FONTS = ['"Brush Script MT", cursive', '"Segoe Script", cursive', 'Georgia, serif']

export default function SignatureDialog() {
  const open = useSignatureStore((s) => s.dialogOpen)
  const close = useSignatureStore((s) => s.closeDialog)
  const setPending = useSignatureStore((s) => s.setPending)
  const [tab, setTab] = useState<'draw' | 'type' | 'upload'>('draw')
  const [typedName, setTypedName] = useState('')
  const [typedFont, setTypedFont] = useState(SCRIPT_FONTS[0])
  const [hasDrawing, setHasDrawing] = useState(false)
  const padRef = useRef<SignaturePadHandle | null>(null)

  if (!open) return null

  const enterPlacementMode = () => useUiStore.getState().setActiveTool('sign')

  const confirmDraw = () => {
    if (!padRef.current) return
    setPending(padRef.current.toDataUrl(), 'drawn')
    enterPlacementMode()
  }

  const confirmType = () => {
    if (!typedName.trim()) return
    const canvas = document.createElement('canvas')
    canvas.width = 480
    canvas.height = 140
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#00000000'
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = '#111827'
    ctx.font = `52px ${typedFont}`
    ctx.textBaseline = 'middle'
    ctx.fillText(typedName, 16, canvas.height / 2)
    setPending(canvas.toDataURL('image/png'), 'typed', typedName)
    enterPlacementMode()
  }

  const confirmUpload = (file: File) => {
    const reader = new FileReader()
    reader.onload = () => {
      setPending(reader.result as string, 'uploaded-image')
      enterPlacementMode()
    }
    reader.readAsDataURL(file)
  }

  return (
    <Modal onClose={close} title="Signatur erstellen">
      <div className="mb-3 flex gap-1 border-b border-[var(--color-border)]">
        {(['draw', 'type', 'upload'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3 py-2 text-sm ${tab === t ? 'border-b-2 border-[var(--color-accent)] text-[var(--color-accent)]' : 'text-[var(--color-text-muted)]'}`}
          >
            {t === 'draw' ? 'Zeichnen' : t === 'type' ? 'Eingeben' : 'Bild hochladen'}
          </button>
        ))}
      </div>

      {tab === 'draw' && (
        <div>
          <SignaturePad apiRef={padRef} onChange={setHasDrawing} />
          <div className="mt-3 flex justify-between">
            <button onClick={() => padRef.current?.clear()} className="rounded border border-[var(--color-border)] px-3 py-1.5 text-sm">
              Löschen
            </button>
            <button
              disabled={!hasDrawing}
              onClick={confirmDraw}
              className="rounded bg-[var(--color-accent)] px-4 py-1.5 text-sm text-[var(--color-accent-contrast)] disabled:opacity-50"
            >
              Übernehmen
            </button>
          </div>
        </div>
      )}

      {tab === 'type' && (
        <div>
          <input
            value={typedName}
            onChange={(e) => setTypedName(e.target.value)}
            placeholder="Vollständiger Name"
            className="mb-3 w-full rounded border border-[var(--color-border)] bg-transparent p-2"
          />
          <div className="mb-3 flex gap-2">
            {SCRIPT_FONTS.map((f) => (
              <button
                key={f}
                onClick={() => setTypedFont(f)}
                style={{ fontFamily: f }}
                className={`flex-1 rounded border p-2 text-lg ${typedFont === f ? 'border-[var(--color-accent)]' : 'border-[var(--color-border)]'}`}
              >
                {typedName || 'Signatur'}
              </button>
            ))}
          </div>
          <div className="flex justify-end">
            <button
              disabled={!typedName.trim()}
              onClick={confirmType}
              className="rounded bg-[var(--color-accent)] px-4 py-1.5 text-sm text-[var(--color-accent-contrast)] disabled:opacity-50"
            >
              Übernehmen
            </button>
          </div>
        </div>
      )}

      {tab === 'upload' && (
        <div>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => e.target.files?.[0] && confirmUpload(e.target.files[0])}
            className="w-full text-sm"
          />
          <p className="mt-2 text-xs text-[var(--color-text-muted)]">PNG mit transparentem Hintergrund empfohlen.</p>
        </div>
      )}

      <p className="mt-4 border-t border-[var(--color-border)] pt-3 text-[11px] text-[var(--color-text-muted)]">
        Dies ist eine <strong>visuelle</strong> Signatur (Bild), keine kryptografische digitale Signatur. Siehe
        Dokument-Sicherheit für zertifikatsbasierte Signaturen (Erweiterungspunkt).
      </p>
    </Modal>
  )
}
