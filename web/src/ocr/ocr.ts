import { createWorker, type Worker } from 'tesseract.js'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { useDocumentsStore } from '@/state/documentsStore'
import { historyManager } from '@/history/historyManager'
import { proxyRegistry } from '@/pdf/proxyRegistry'
import type { Command } from '@/history/Command'

export { OCR_LANGUAGES } from './languages'

const OCR_RASTER_SCALE = 2.5

export interface OcrProgress {
  pageIndex: number
  totalPages: number
  status: string
  progress: number
}

/**
 * Runs OCR over the given pages and bakes an invisible (alpha = 0), but
 * fully real and selectable, text layer at each recognized word's
 * position -- producing a searchable PDF while leaving the visible
 * (scanned) page image untouched. Words are drawn as ordinary PDF text
 * objects; using alpha 0 rather than the PDF "invisible" text-rendering
 * mode (Tr 3) was the pragmatic choice here since pdf-lib's high-level API
 * does not expose the render mode directly, but both are transparent to
 * text extraction/search in pdf.js and Acrobat.
 */
export async function ocrDocument(
  documentId: string,
  pageIndices: number[],
  langCodes: string[],
  onProgress?: (p: OcrProgress) => void,
): Promise<void> {
  const doc = useDocumentsStore.getState().documents.find((d) => d.id === documentId)
  const proxy = proxyRegistry.get(documentId)
  if (!doc || !proxy) return

  const worker: Worker = await createWorker(langCodes, undefined, {
    logger: (m) => {
      if (m.status && typeof m.progress === 'number') {
        onProgress?.({ pageIndex: -1, totalPages: pageIndices.length, status: m.status, progress: m.progress })
      }
    },
  })

  const previousBytes = doc.workingBytes
  const pdfDoc = await PDFDocument.load(previousBytes, { ignoreEncryption: true })
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica)

  try {
    for (let i = 0; i < pageIndices.length; i++) {
      const pageIndex = pageIndices[i]
      onProgress?.({ pageIndex, totalPages: pageIndices.length, status: 'rendering', progress: 0 })

      const pdfjsPage = await proxy.getPage(pageIndex + 1)
      const viewport = pdfjsPage.getViewport({ scale: OCR_RASTER_SCALE, rotation: pdfjsPage.rotate })
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(viewport.width)
      canvas.height = Math.ceil(viewport.height)
      const ctx = canvas.getContext('2d')
      if (!ctx) continue
      await pdfjsPage.render({ canvasContext: ctx, viewport }).promise

      const result = await worker.recognize(canvas)
      const page = pdfDoc.getPage(pageIndex)
      const pageHeight = page.getHeight()

      for (const block of result.data.blocks ?? []) {
        for (const paragraph of block.paragraphs) {
          for (const line of paragraph.lines) {
            for (const word of line.words) {
              if (!word.text.trim()) continue
              const x = word.bbox.x0 / OCR_RASTER_SCALE
              const yTop = word.bbox.y0 / OCR_RASTER_SCALE
              const heightPt = (word.bbox.y1 - word.bbox.y0) / OCR_RASTER_SCALE
              const fontSize = Math.max(4, heightPt * 0.85)
              page.drawText(word.text, {
                x,
                y: pageHeight - yTop - heightPt,
                size: fontSize,
                font,
                color: rgb(0, 0, 0),
                opacity: 0,
              })
            }
          }
        }
      }
    }
  } finally {
    await worker.terminate()
  }

  const newBytes = await pdfDoc.save()
  const command: Command = {
    label: `OCR (${pageIndices.length} Seite(n))`,
    do: () => {
      void useDocumentsStore.getState().applyMutation(documentId, newBytes)
    },
    undo: () => {
      void useDocumentsStore.getState().applyMutation(documentId, previousBytes)
    },
  }
  historyManager.get(documentId).execute(command)
}
