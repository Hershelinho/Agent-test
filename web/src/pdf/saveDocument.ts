import { PDFDocument } from 'pdf-lib'
import { useDocumentsStore } from '@/state/documentsStore'
import { useAnnotationsStore } from '@/state/annotationsStore'
import { useFormsStore } from '@/state/formsStore'
import { writeOutlineToPdf } from './bookmarks'
import { bakeAnnotationsIntoPdf } from './bakeAnnotations'
import { bakeFormFieldsIntoPdf } from './forms'
import { downloadBytes } from './attachments'
import { asArrayBufferView } from '@/utils/bytes'

/** Builds the final exportable bytes: outline, annotations, and form fields burned into the current working bytes. */
export async function buildExportBytes(documentId: string): Promise<Uint8Array> {
  const doc = useDocumentsStore.getState().documents.find((d) => d.id === documentId)
  if (!doc) throw new Error('Document not found')
  const pdfDoc = await PDFDocument.load(doc.workingBytes, { ignoreEncryption: true })
  writeOutlineToPdf(pdfDoc, doc.outline)
  const annotations = useAnnotationsStore.getState().byDocument[documentId] ?? []
  await bakeAnnotationsIntoPdf(pdfDoc, annotations)
  const fields = useFormsStore.getState().byDocument[documentId] ?? []
  await bakeFormFieldsIntoPdf(pdfDoc, fields)
  return pdfDoc.save()
}

export async function saveDocument(documentId: string) {
  const doc = useDocumentsStore.getState().documents.find((d) => d.id === documentId)
  if (!doc) return
  const bytes = await buildExportBytes(documentId)

  if (doc.fileHandle) {
    try {
      const writable = await doc.fileHandle.createWritable()
      await writable.write(asArrayBufferView(bytes))
      await writable.close()
      useDocumentsStore.getState().markSaved(documentId, bytes)
      return
    } catch (err) {
      console.warn('Direct save failed, falling back to download', err)
    }
  }
  downloadBytes(bytes, doc.fileName, 'application/pdf')
  useDocumentsStore.getState().markSaved(documentId, bytes)
}

export async function saveDocumentAs(documentId: string, fileName: string) {
  const bytes = await buildExportBytes(documentId)
  downloadBytes(bytes, fileName, 'application/pdf')
  useDocumentsStore.getState().updateDocument(documentId, { fileName })
  useDocumentsStore.getState().markSaved(documentId, bytes)
}
