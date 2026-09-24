import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { useDocumentsStore } from '@/state/documentsStore'
import type { PageOrientation } from '@/types/document'

export type PageSizeName = 'A4' | 'A3' | 'Letter' | 'Custom'

export const PAGE_SIZES_PT: Record<Exclude<PageSizeName, 'Custom'>, [number, number]> = {
  A4: [595.28, 841.89],
  A3: [841.89, 1190.55],
  Letter: [612, 792],
}

export interface PageSetup {
  size: PageSizeName
  customWidthPt?: number
  customHeightPt?: number
  orientation: PageOrientation
  marginPt: number
  header?: string
  footer?: string
  pageNumbers: boolean
}

export function resolvePageSize(setup: PageSetup): [number, number] {
  let [w, h] =
    setup.size === 'Custom'
      ? [setup.customWidthPt ?? 595.28, setup.customHeightPt ?? 841.89]
      : PAGE_SIZES_PT[setup.size]
  if (setup.orientation === 'landscape' && w < h) [w, h] = [h, w]
  if (setup.orientation === 'portrait' && w > h) [w, h] = [h, w]
  return [w, h]
}

async function decorate(pdfDoc: PDFDocument, setup: PageSetup) {
  if (!setup.header && !setup.footer && !setup.pageNumbers) return
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const pages = pdfDoc.getPages()
  pages.forEach((page, i) => {
    const { width, height } = page.getSize()
    if (setup.header) {
      page.drawText(setup.header!, { x: setup.marginPt, y: height - setup.marginPt / 1.5, size: 9, font, color: rgb(0.4, 0.4, 0.4) })
    }
    if (setup.footer) {
      page.drawText(setup.footer!, { x: setup.marginPt, y: setup.marginPt / 2, size: 9, font, color: rgb(0.4, 0.4, 0.4) })
    }
    if (setup.pageNumbers) {
      const label = `${i + 1} / ${pages.length}`
      const textWidth = font.widthOfTextAtSize(label, 9)
      page.drawText(label, { x: width - setup.marginPt - textWidth, y: setup.marginPt / 2, size: 9, font, color: rgb(0.4, 0.4, 0.4) })
    }
  })
}

export async function createBlankDocument(fileName: string, setup: PageSetup, numPages = 1): Promise<string> {
  const pdfDoc = await PDFDocument.create()
  const [w, h] = resolvePageSize(setup)
  for (let i = 0; i < numPages; i++) pdfDoc.addPage([w, h])
  await decorate(pdfDoc, setup)
  pdfDoc.setProducer('PDF Studio')
  pdfDoc.setCreator('PDF Studio')
  const bytes = await pdfDoc.save()
  return useDocumentsStore.getState().openBytes(fileName, bytes)
}

export async function createDocumentFromText(fileName: string, text: string, setup: PageSetup): Promise<string> {
  const pdfDoc = await PDFDocument.create()
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const [w, h] = resolvePageSize(setup)
  const fontSize = 11
  const lineHeight = fontSize * 1.4
  const usableWidth = w - setup.marginPt * 2
  const maxLinesPerPage = Math.floor((h - setup.marginPt * 2) / lineHeight)

  const wrapped: string[] = []
  for (const paragraph of text.split('\n')) {
    if (paragraph.trim() === '') {
      wrapped.push('')
      continue
    }
    let line = ''
    for (const word of paragraph.split(' ')) {
      const test = line ? `${line} ${word}` : word
      if (font.widthOfTextAtSize(test, fontSize) > usableWidth && line) {
        wrapped.push(line)
        line = word
      } else {
        line = test
      }
    }
    wrapped.push(line)
  }

  for (let i = 0; i < wrapped.length || i === 0; i += maxLinesPerPage) {
    const page = pdfDoc.addPage([w, h])
    const chunk = wrapped.slice(i, i + maxLinesPerPage)
    chunk.forEach((line, li) => {
      page.drawText(line, { x: setup.marginPt, y: h - setup.marginPt - li * lineHeight, size: fontSize, font })
    })
    if (wrapped.length === 0) break
  }

  await decorate(pdfDoc, setup)
  pdfDoc.setProducer('PDF Studio')
  const bytes = await pdfDoc.save()
  return useDocumentsStore.getState().openBytes(fileName, bytes)
}

export async function createDocumentFromImages(fileName: string, files: File[], setup: PageSetup): Promise<string> {
  const pdfDoc = await PDFDocument.create()
  const [w, h] = resolvePageSize(setup)
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer())
    const img = file.type === 'image/png' ? await pdfDoc.embedPng(bytes) : await pdfDoc.embedJpg(bytes)
    const page = pdfDoc.addPage([w, h])
    const usableW = w - setup.marginPt * 2
    const usableH = h - setup.marginPt * 2
    const scale = Math.min(usableW / img.width, usableH / img.height)
    const drawW = img.width * scale
    const drawH = img.height * scale
    page.drawImage(img, {
      x: (w - drawW) / 2,
      y: (h - drawH) / 2,
      width: drawW,
      height: drawH,
    })
  }
  pdfDoc.setProducer('PDF Studio')
  const bytes = await pdfDoc.save()
  return useDocumentsStore.getState().openBytes(fileName, bytes)
}
