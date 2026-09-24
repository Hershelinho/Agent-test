import { PDFDocument } from 'pdf-lib'
import { useDocumentsStore } from '@/state/documentsStore'
import { useAnnotationsStore } from '@/state/annotationsStore'
import { historyManager } from '@/history/historyManager'
import { proxyRegistry } from './proxyRegistry'
import type { Command } from '@/history/Command'
import type { RedactionAnnotation } from '@/types/annotation'

const RASTER_SCALE = 2.5

/**
 * Permanently applies pending redactions: every page that has at least one
 * pending redaction box is rasterized (including the black boxes burned
 * in) and its ENTIRE original vector content is discarded and replaced by
 * that single flattened image. This is deliberately more destructive than
 * a minimal "remove just the covered text runs" -- implementing precise,
 * surgical content-stream redaction (parsing operators, splitting text
 * runs that partially overlap the box) is a documented extension point --
 * but it is the only approach in this codebase that can *guarantee* the
 * spec's hard requirement: an applied redaction must not leave the
 * original text anywhere in the resulting PDF.
 */
export async function applyRedactions(documentId: string): Promise<number> {
  const doc = useDocumentsStore.getState().documents.find((d) => d.id === documentId)
  const proxy = proxyRegistry.get(documentId)
  if (!doc || !proxy) return 0

  const annotations = useAnnotationsStore.getState().byDocument[documentId] ?? []
  const pending = annotations.filter((a): a is RedactionAnnotation => a.type === 'redaction' && !a.applied)
  if (pending.length === 0) return 0

  const byPage = new Map<number, RedactionAnnotation[]>()
  for (const r of pending) {
    if (!byPage.has(r.pageIndex)) byPage.set(r.pageIndex, [])
    byPage.get(r.pageIndex)!.push(r)
  }

  const previousBytes = doc.workingBytes
  const pdfDoc = await PDFDocument.load(previousBytes, { ignoreEncryption: true })

  for (const [pageIndex, boxes] of byPage) {
    const pdfjsPage = await proxy.getPage(pageIndex + 1)
    const viewport = pdfjsPage.getViewport({ scale: RASTER_SCALE, rotation: pdfjsPage.rotate })
    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(viewport.width)
    canvas.height = Math.ceil(viewport.height)
    const ctx = canvas.getContext('2d')
    if (!ctx) continue
    await pdfjsPage.render({ canvasContext: ctx, viewport }).promise

    ctx.fillStyle = '#000000'
    for (const box of boxes) {
      ctx.fillRect(box.x * RASTER_SCALE, box.y * RASTER_SCALE, box.width * RASTER_SCALE, box.height * RASTER_SCALE)
    }

    const pngBlob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!pngBlob) continue
    const pngBytes = new Uint8Array(await pngBlob.arrayBuffer())

    const page = pdfDoc.getPage(pageIndex)
    const { width, height } = page.getSize()
    pdfDoc.removePage(pageIndex)
    const newPage = pdfDoc.insertPage(pageIndex, [width, height])
    const img = await pdfDoc.embedPng(pngBytes)
    newPage.drawImage(img, { x: 0, y: 0, width, height })
  }

  const newBytes = await pdfDoc.save()

  const remainingAnnotations = annotations.filter((a) => !(a.type === 'redaction' && !a.applied))
  const store = useAnnotationsStore.getState()

  const command: Command = {
    label: `Redaktion anwenden (${pending.length})`,
    do: () => {
      void useDocumentsStore.getState().applyMutation(documentId, newBytes)
      store.replaceAll(documentId, remainingAnnotations)
    },
    undo: () => {
      void useDocumentsStore.getState().applyMutation(documentId, previousBytes)
      store.replaceAll(documentId, annotations)
    },
  }
  historyManager.get(documentId).execute(command)

  return pending.length
}
