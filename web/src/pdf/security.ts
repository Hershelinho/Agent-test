import { PDFDocument } from 'pdf-lib'
import { useDocumentsStore } from '@/state/documentsStore'
import { applyStandardEncryption, type EncryptOptions } from '@/security/standardSecurityHandler'
import { downloadBytes } from './attachments'
import { pdfjsLib } from './pdfjs'

/**
 * Produces an encrypted copy of the document for download. This is
 * deliberately NOT applied to the live working document: pdf-lib (used
 * everywhere else in the app to keep editing a PDF) cannot read back
 * content encrypted with our from-scratch security handler, so treating
 * "protect" as an in-place mutation would make the document unopenable by
 * the rest of the app. Protection is therefore a one-way export, exactly
 * like "Save As" -- the original stays open and editable.
 */
export async function protectDocument(documentId: string, options: EncryptOptions, downloadFileName?: string): Promise<Uint8Array> {
  const doc = useDocumentsStore.getState().documents.find((d) => d.id === documentId)
  if (!doc) throw new Error('Document not found')
  const pdfDoc = await PDFDocument.load(doc.workingBytes, { ignoreEncryption: true })
  applyStandardEncryption(pdfDoc, options)
  // Object streams would bundle several objects under one key, which
  // conflicts with per-object RC4 keys already baked into their strings.
  const bytes = await pdfDoc.save({ useObjectStreams: false })

  const opensCorrectly = await verifyEncryptedPdfOpens(bytes, options.userPassword)
  if (!opensCorrectly) {
    throw new Error('Die verschlüsselte Datei konnte nicht selbst verifiziert werden. Bitte erneut versuchen.')
  }

  if (downloadFileName) downloadBytes(bytes, downloadFileName, 'application/pdf')
  return bytes
}

/** Self-check: re-opens the freshly encrypted bytes with pdf.js before we hand them to the user. */
export async function verifyEncryptedPdfOpens(bytes: Uint8Array, password: string): Promise<boolean> {
  try {
    const proxy = await pdfjsLib.getDocument({ data: bytes.slice(), password }).promise
    await proxy.getPage(1)
    await proxy.loadingTask.destroy()
    return true
  } catch {
    return false
  }
}
