import { useState } from 'react'
import Modal from '@/components/common/Modal'
import { useDocumentsStore } from '@/state/documentsStore'
import { protectDocument } from '@/pdf/security'
import { FULL_PERMISSIONS, type PdfPermissions } from '@/types/document'

const PERMISSION_LABELS: Array<{ key: keyof PdfPermissions; label: string }> = [
  { key: 'printing', label: 'Drucken erlauben' },
  { key: 'highQualityPrinting', label: 'Hochqualitatives Drucken erlauben' },
  { key: 'modifying', label: 'Bearbeiten erlauben' },
  { key: 'copying', label: 'Kopieren erlauben' },
  { key: 'annotating', label: 'Kommentieren erlauben' },
  { key: 'fillingForms', label: 'Formulare ausfüllen erlauben' },
  { key: 'documentAssembly', label: 'Seiten organisieren erlauben' },
  { key: 'contentAccessibility', label: 'Barrierefreiheits-Extraktion erlauben' },
]

export default function ProtectDialog({ documentId, onClose }: { documentId: string; onClose: () => void }) {
  const doc = useDocumentsStore((s) => s.documents.find((d) => d.id === documentId))
  const [userPassword, setUserPassword] = useState('')
  const [ownerPassword, setOwnerPassword] = useState('')
  const [permissions, setPermissions] = useState<PdfPermissions>(FULL_PERMISSIONS)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  if (!doc) return null

  const run = async () => {
    if (!userPassword) return
    setBusy(true)
    try {
      const name = doc.fileName.replace(/\.pdf$/i, '') + '_geschuetzt.pdf'
      await protectDocument(documentId, { userPassword, ownerPassword: ownerPassword || userPassword, permissions }, name)
      setDone(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title="PDF schützen / verschlüsseln" onClose={onClose}>
      <p className="mb-3 text-xs text-[var(--color-text-muted)]">
        Erstellt eine <strong>verschlüsselte Kopie</strong> (RC4-40, PDF Standard Security Handler) zum Download. Das
        geöffnete Dokument bleibt unverschlüsselt und weiterhin bearbeitbar.
      </p>

      <label className="mb-3 flex flex-col gap-1 text-xs">
        <span className="text-[var(--color-text-muted)]">Kennwort zum Öffnen (erforderlich)</span>
        <input type="password" value={userPassword} onChange={(e) => setUserPassword(e.target.value)} className="rounded border border-[var(--color-border)] bg-transparent p-1.5" />
      </label>
      <label className="mb-4 flex flex-col gap-1 text-xs">
        <span className="text-[var(--color-text-muted)]">Berechtigungskennwort (optional, sonst = obiges)</span>
        <input type="password" value={ownerPassword} onChange={(e) => setOwnerPassword(e.target.value)} className="rounded border border-[var(--color-border)] bg-transparent p-1.5" />
      </label>

      <div className="mb-4 grid grid-cols-2 gap-1.5">
        {PERMISSION_LABELS.map((p) => (
          <label key={p.key} className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={permissions[p.key]}
              onChange={(e) => setPermissions((prev) => ({ ...prev, [p.key]: e.target.checked }))}
            />
            {p.label}
          </label>
        ))}
      </div>

      {done && <div className="mb-3 rounded border border-green-400/50 bg-green-400/10 p-2 text-xs">Geschützte Kopie wurde heruntergeladen.</div>}

      <div className="flex justify-end">
        <button disabled={busy || !userPassword} onClick={run} className="rounded bg-[var(--color-accent)] px-4 py-2 text-sm text-[var(--color-accent-contrast)] disabled:opacity-50">
          {busy ? 'Verschlüssele…' : 'Verschlüsselte Kopie herunterladen'}
        </button>
      </div>
    </Modal>
  )
}
