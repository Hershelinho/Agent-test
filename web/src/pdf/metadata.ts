import { runTransform } from './pageOps'
import type { PdfDocumentInfo } from '@/types/document'
import { useDocumentsStore } from '@/state/documentsStore'

export async function updateDocumentMetadata(documentId: string, patch: Partial<PdfDocumentInfo>) {
  await runTransform(documentId, 'Metadaten bearbeiten', async (pdfDoc) => {
    if (patch.title !== undefined) pdfDoc.setTitle(patch.title)
    if (patch.author !== undefined) pdfDoc.setAuthor(patch.author)
    if (patch.subject !== undefined) pdfDoc.setSubject(patch.subject)
    if (patch.keywords !== undefined) pdfDoc.setKeywords(patch.keywords.split(',').map((k) => k.trim()).filter(Boolean))
    if (patch.creator !== undefined) pdfDoc.setCreator(patch.creator)
    pdfDoc.setProducer('PDF Studio')
    pdfDoc.setModificationDate(new Date())
  })
  useDocumentsStore.getState().updateDocument(documentId, {
    info: { ...useDocumentsStore.getState().documents.find((d) => d.id === documentId)?.info, ...patch },
  })
}
