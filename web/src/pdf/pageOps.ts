import { PDFDocument, degrees, type PDFPage } from 'pdf-lib'
import { v4 as uuid } from 'uuid'
import { useDocumentsStore } from '@/state/documentsStore'
import { historyManager } from '@/history/historyManager'
import type { Command } from '@/history/Command'

async function loadWorking(documentId: string): Promise<{ pdfDoc: PDFDocument; previousBytes: Uint8Array } | null> {
  const doc = useDocumentsStore.getState().documents.find((d) => d.id === documentId)
  if (!doc) return null
  const pdfDoc = await PDFDocument.load(doc.workingBytes, { ignoreEncryption: true })
  return { pdfDoc, previousBytes: doc.workingBytes }
}

/**
 * Core primitive for every in-place page/document structure change.
 * `transform` receives the current working PDFDocument and returns the
 * PDFDocument to persist (usually the same instance, mutated; sometimes a
 * freshly built one, e.g. for reordering). The resulting bytes are pushed
 * through the undo/redo history as a single whole-document snapshot swap,
 * which is simple and correct even though it is not a minimal diff.
 */
export async function runTransform(
  documentId: string,
  label: string,
  transform: (pdfDoc: PDFDocument) => Promise<PDFDocument | void>,
) {
  const loaded = await loadWorking(documentId)
  if (!loaded) return
  const { pdfDoc, previousBytes } = loaded
  const result = (await transform(pdfDoc)) ?? pdfDoc
  const newBytes = await result.save()

  const command: Command = {
    label,
    do: () => {
      void useDocumentsStore.getState().applyMutation(documentId, newBytes)
    },
    undo: () => {
      void useDocumentsStore.getState().applyMutation(documentId, previousBytes)
    },
  }
  historyManager.get(documentId).execute(command)
}

export async function deletePage(documentId: string, pageIndex: number) {
  await runTransform(documentId, `Delete page ${pageIndex + 1}`, async (pdfDoc) => {
    pdfDoc.removePage(pageIndex)
  })
}

export async function duplicatePage(documentId: string, pageIndex: number) {
  await runTransform(documentId, `Duplicate page ${pageIndex + 1}`, async (pdfDoc) => {
    const [copied] = await pdfDoc.copyPages(pdfDoc, [pageIndex])
    pdfDoc.insertPage(pageIndex + 1, copied)
  })
}

export async function rotatePage(documentId: string, pageIndex: number, deltaDeg: 90 | -90 | 180) {
  await runTransform(documentId, `Rotate page ${pageIndex + 1}`, async (pdfDoc) => {
    const page = pdfDoc.getPage(pageIndex)
    const current = page.getRotation().angle
    page.setRotation(degrees((current + deltaDeg + 360) % 360))
  })
}

export async function rotateAllPages(documentId: string, deltaDeg: 90 | -90 | 180) {
  await runTransform(documentId, 'Rotate all pages', async (pdfDoc) => {
    for (const page of pdfDoc.getPages()) {
      const current = page.getRotation().angle
      page.setRotation(degrees((current + deltaDeg + 360) % 360))
    }
  })
}

export async function reorderPages(documentId: string, fromIndex: number, toIndex: number) {
  await runTransform(documentId, `Move page ${fromIndex + 1}`, async (pdfDoc) => {
    const order = pdfDoc.getPageIndices()
    const [moved] = order.splice(fromIndex, 1)
    order.splice(toIndex, 0, moved)
    const newDoc = await PDFDocument.create()
    copyDocMetadata(pdfDoc, newDoc)
    const pages = await newDoc.copyPages(pdfDoc, order)
    pages.forEach((p) => newDoc.addPage(p))
    return newDoc
  })
}

export async function reorderAllPages(documentId: string, newOrder: number[]) {
  await runTransform(documentId, 'Reorder pages', async (pdfDoc) => {
    const newDoc = await PDFDocument.create()
    copyDocMetadata(pdfDoc, newDoc)
    const pages = await newDoc.copyPages(pdfDoc, newOrder)
    pages.forEach((p) => newDoc.addPage(p))
    return newDoc
  })
}

export type PageSizePreset = 'A4' | 'A3' | 'Letter' | 'current'

const PAGE_SIZES_PT: Record<Exclude<PageSizePreset, 'current'>, [number, number]> = {
  A4: [595.28, 841.89],
  A3: [841.89, 1190.55],
  Letter: [612, 792],
}

export async function insertBlankPage(
  documentId: string,
  atIndex: number,
  size: PageSizePreset = 'A4',
  orientation: 'portrait' | 'landscape' = 'portrait',
) {
  await runTransform(documentId, 'Insert blank page', async (pdfDoc) => {
    let [w, h] = size === 'current' ? [pdfDoc.getPage(0)?.getWidth() ?? 595.28, pdfDoc.getPage(0)?.getHeight() ?? 841.89] : PAGE_SIZES_PT[size]
    if (orientation === 'landscape' && w < h) [w, h] = [h, w]
    if (orientation === 'portrait' && w > h) [w, h] = [h, w]
    pdfDoc.insertPage(atIndex, [w, h])
  })
}

export async function extractPages(documentId: string, indices: number[], newFileName: string): Promise<string> {
  const doc = useDocumentsStore.getState().documents.find((d) => d.id === documentId)
  if (!doc) throw new Error('Document not found')
  const src = await PDFDocument.load(doc.workingBytes, { ignoreEncryption: true })
  const newDoc = await PDFDocument.create()
  copyDocMetadata(src, newDoc)
  const pages = await newDoc.copyPages(src, indices)
  pages.forEach((p) => newDoc.addPage(p))
  const bytes = await newDoc.save()
  return useDocumentsStore.getState().openBytes(newFileName, bytes)
}

export async function replacePageWithBlank(documentId: string, pageIndex: number) {
  await runTransform(documentId, `Replace page ${pageIndex + 1}`, async (pdfDoc) => {
    const old = pdfDoc.getPage(pageIndex)
    const { width, height } = old.getSize()
    pdfDoc.removePage(pageIndex)
    pdfDoc.insertPage(pageIndex, [width, height])
  })
}

export async function replacePageWithImage(documentId: string, pageIndex: number, imageBytes: Uint8Array, mime: string) {
  await runTransform(documentId, `Replace page ${pageIndex + 1} with image`, async (pdfDoc) => {
    const old = pdfDoc.getPage(pageIndex)
    const { width, height } = old.getSize()
    pdfDoc.removePage(pageIndex)
    const page = pdfDoc.insertPage(pageIndex, [width, height])
    const img = mime === 'image/png' ? await pdfDoc.embedPng(imageBytes) : await pdfDoc.embedJpg(imageBytes)
    const scale = Math.min(width / img.width, height / img.height)
    const w = img.width * scale
    const h = img.height * scale
    page.drawImage(img, { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h })
  })
}

function copyDocMetadata(src: PDFDocument, dest: PDFDocument) {
  try {
    dest.setTitle(src.getTitle() ?? '')
    dest.setAuthor(src.getAuthor() ?? '')
    dest.setSubject(src.getSubject() ?? '')
    dest.setKeywords(src.getKeywords()?.split(',') ?? [])
    dest.setCreator(src.getCreator() ?? 'PDF Studio')
    dest.setProducer('PDF Studio')
  } catch {
    // metadata is best-effort
  }
}

export async function mergeDocuments(documentIds: string[], outputFileName: string): Promise<string> {
  const store = useDocumentsStore.getState()
  const newDoc = await PDFDocument.create()
  for (const id of documentIds) {
    const doc = store.documents.find((d) => d.id === id)
    if (!doc) continue
    const src = await PDFDocument.load(doc.workingBytes, { ignoreEncryption: true })
    const pages = await newDoc.copyPages(src, src.getPageIndices())
    pages.forEach((p) => newDoc.addPage(p))
  }
  const bytes = await newDoc.save()
  return store.openBytes(outputFileName, bytes)
}

export interface SplitRange {
  from: number
  to: number
  name: string
}

export async function splitDocumentToTabs(documentId: string, ranges: SplitRange[]): Promise<string[]> {
  const doc = useDocumentsStore.getState().documents.find((d) => d.id === documentId)
  if (!doc) return []
  const src = await PDFDocument.load(doc.workingBytes, { ignoreEncryption: true })
  const ids: string[] = []
  for (const range of ranges) {
    const newDoc = await PDFDocument.create()
    copyDocMetadata(src, newDoc)
    const indices = Array.from({ length: range.to - range.from + 1 }, (_, i) => range.from + i)
    const pages = await newDoc.copyPages(src, indices)
    pages.forEach((p) => newDoc.addPage(p))
    const bytes = await newDoc.save()
    ids.push(await useDocumentsStore.getState().openBytes(range.name, bytes))
  }
  return ids
}

export function splitEvenlyIntoRanges(numPages: number, pagesPerFile: number, baseName: string): SplitRange[] {
  const ranges: SplitRange[] = []
  let part = 1
  for (let start = 0; start < numPages; start += pagesPerFile) {
    const end = Math.min(numPages, start + pagesPerFile) - 1
    ranges.push({ from: start, to: end, name: `${baseName}_part${part}.pdf` })
    part++
  }
  return ranges
}

export async function exportPagesAsPdf(documentId: string, indices: number[]): Promise<Uint8Array> {
  const doc = useDocumentsStore.getState().documents.find((d) => d.id === documentId)
  if (!doc) throw new Error('Document not found')
  const src = await PDFDocument.load(doc.workingBytes, { ignoreEncryption: true })
  const newDoc = await PDFDocument.create()
  copyDocMetadata(src, newDoc)
  const pages = await newDoc.copyPages(src, indices)
  pages.forEach((p) => newDoc.addPage(p))
  return newDoc.save()
}

export function pdfPageId() {
  return uuid()
}

export type { PDFPage }
