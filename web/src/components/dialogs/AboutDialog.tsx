import Modal from '@/components/common/Modal'

export default function AboutDialog({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Über PDF Studio" onClose={onClose} width={420}>
      <p className="mb-2 text-sm">
        <strong>PDF Studio</strong> ist eine eigenständige, lokal arbeitende PDF-Anwendung: Ansehen, Erstellen,
        Bearbeiten, Annotieren, Konvertieren, Organisieren, Signieren und Analysieren von PDFs, direkt im Browser.
      </p>
      <p className="mb-2 text-xs text-[var(--color-text-muted)]">
        Verarbeitung erfolgt standardmäßig lokal. Nur die optionalen AI-Funktionen senden Text an einen konfigurierten
        AI-Dienst, serverseitig über einen eigenen Proxy, niemals mit einem API-Key im Browser.
      </p>
      <p className="text-xs text-[var(--color-text-muted)]">
        Gebaut mit React, TypeScript, pdf.js und pdf-lib. Kein Adobe-Code, keine proprietären Assets.
      </p>
    </Modal>
  )
}
