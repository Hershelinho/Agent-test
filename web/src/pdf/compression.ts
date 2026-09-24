import { PDFDict, PDFName, PDFRawStream, PDFArray, PDFRef, PDFDocument } from 'pdf-lib'
import { useDocumentsStore } from '@/state/documentsStore'
import { historyManager } from '@/history/historyManager'
import type { Command } from '@/history/Command'
import { asArrayBufferView } from '@/utils/bytes'

export type CompressionLevel = 'max-quality' | 'high' | 'medium' | 'max-compression'

interface LevelSettings {
  jpegQuality: number
  maxDimension: number | null
  useObjectStreams: boolean
}

const LEVELS: Record<CompressionLevel, LevelSettings> = {
  'max-quality': { jpegQuality: 0.95, maxDimension: null, useObjectStreams: true },
  high: { jpegQuality: 0.85, maxDimension: 2400, useObjectStreams: true },
  medium: { jpegQuality: 0.7, maxDimension: 1600, useObjectStreams: true },
  'max-compression': { jpegQuality: 0.45, maxDimension: 1000, useObjectStreams: true },
}

function filterIsDct(filter: unknown): boolean {
  if (filter instanceof PDFName) return filter.asString() === '/DCTDecode'
  if (filter instanceof PDFArray) {
    for (let i = 0; i < filter.size(); i++) {
      const item = filter.lookup(i)
      if (item instanceof PDFName && item.asString() === '/DCTDecode') return true
    }
  }
  return false
}

async function recompressJpeg(bytes: Uint8Array, quality: number, maxDimension: number | null): Promise<Uint8Array | null> {
  try {
    const blob = new Blob([asArrayBufferView(bytes)], { type: 'image/jpeg' })
    const bitmap = await createImageBitmap(blob)
    let { width, height } = bitmap
    if (maxDimension && Math.max(width, height) > maxDimension) {
      const scale = maxDimension / Math.max(width, height)
      width = Math.round(width * scale)
      height = Math.round(height * scale)
    }
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(bitmap, 0, 0, width, height)
    const outBlob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
    if (!outBlob) return null
    return new Uint8Array(await outBlob.arrayBuffer())
  } catch (err) {
    console.warn('Image recompression failed for one image, keeping original', err)
    return null
  }
}

/**
 * Recompresses embedded baseline JPEG (DCTDecode) images in place. Other
 * filter types (FlateDecode raster, CCITTFax scans, JPX/JPEG2000) are left
 * untouched -- decoding/re-encoding those is a documented extension point,
 * not attempted here to keep this pass fast and safe for arbitrary PDFs.
 */
async function recompressImages(pdfDoc: PDFDocument, settings: LevelSettings): Promise<number> {
  const context = pdfDoc.context
  let processed = 0
  const seenRefs = new Set<string>()

  for (const page of pdfDoc.getPages()) {
    const resources = page.node.Resources()
    if (!resources) continue
    const xObjectRef = resources.get(PDFName.of('XObject'))
    const xObjectDict = context.lookupMaybe(xObjectRef, PDFDict)
    if (!xObjectDict) continue

    for (const [, ref] of xObjectDict.entries()) {
      if (!(ref instanceof PDFRef)) continue
      const key = ref.toString()
      if (seenRefs.has(key)) continue
      seenRefs.add(key)

      const lookedUp = context.lookup(ref)
      if (!(lookedUp instanceof PDFRawStream)) continue
      const stream = lookedUp
      const subtype = stream.dict.get(PDFName.of('Subtype'))
      if (!(subtype instanceof PDFName) || subtype.asString() !== '/Image') continue
      const filter = stream.dict.get(PDFName.of('Filter'))
      if (!filterIsDct(filter)) continue

      const newBytes = await recompressJpeg(stream.getContents(), settings.jpegQuality, settings.maxDimension)
      if (!newBytes || newBytes.byteLength >= stream.getContentsSize()) continue

      const newDict = context.obj({})
      for (const [k, v] of stream.dict.entries()) newDict.set(k, v)
      newDict.set(PDFName.of('Length'), context.obj(newBytes.byteLength))
      newDict.set(PDFName.of('Filter'), PDFName.of('DCTDecode'))
      const newStream = PDFRawStream.of(newDict, newBytes)
      context.assign(ref, newStream)
      processed++
    }
  }
  return processed
}

export interface CompressionResult {
  beforeBytes: number
  afterBytes: number
  ratioPercent: number
  imagesRecompressed: number
}

export async function compressDocument(documentId: string, level: CompressionLevel): Promise<CompressionResult> {
  const doc = useDocumentsStore.getState().documents.find((d) => d.id === documentId)
  if (!doc) throw new Error('Document not found')
  const settings = LEVELS[level]
  const pdfDoc = await PDFDocument.load(doc.workingBytes, { ignoreEncryption: true })

  const imagesRecompressed = level === 'max-quality' ? 0 : await recompressImages(pdfDoc, settings)

  const newBytes = await pdfDoc.save({ useObjectStreams: settings.useObjectStreams })
  const previousBytes = doc.workingBytes

  const command: Command = {
    label: `Komprimieren (${level})`,
    do: () => {
      void useDocumentsStore.getState().applyMutation(documentId, newBytes)
    },
    undo: () => {
      void useDocumentsStore.getState().applyMutation(documentId, previousBytes)
    },
  }
  historyManager.get(documentId).execute(command)

  return {
    beforeBytes: previousBytes.byteLength,
    afterBytes: newBytes.byteLength,
    ratioPercent: Math.round((1 - newBytes.byteLength / previousBytes.byteLength) * 100),
    imagesRecompressed,
  }
}
