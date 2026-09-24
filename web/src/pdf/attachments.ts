import { PDFDict, PDFName } from 'pdf-lib'
import { proxyRegistry } from './proxyRegistry'
import { runTransform } from './pageOps'
import { asArrayBufferView } from '@/utils/bytes'

export interface EmbeddedFileEntry {
  name: string
  sizeBytes: number
  description?: string
  mimeType?: string
}

interface PdfjsAttachment {
  filename: string
  content: Uint8Array | null
  description?: string
}

export async function listEmbeddedFiles(documentId: string): Promise<EmbeddedFileEntry[]> {
  const proxy = proxyRegistry.get(documentId)
  if (!proxy) return []
  const attachments = (await proxy.getAttachments()) as Record<string, PdfjsAttachment> | null
  if (!attachments) return []
  return Object.entries(attachments).map(([name, att]) => ({
    name,
    sizeBytes: att.content?.byteLength ?? 0,
    description: att.description,
    mimeType: undefined,
  }))
}

export async function getEmbeddedFileBytes(documentId: string, name: string): Promise<Uint8Array | null> {
  const proxy = proxyRegistry.get(documentId)
  if (!proxy) return null
  const attachments = (await proxy.getAttachments()) as Record<string, PdfjsAttachment> | null
  const att = attachments?.[name]
  return att?.content ? new Uint8Array(att.content) : null
}

export function downloadBytes(bytes: Uint8Array, fileName: string, mime = 'application/octet-stream') {
  const blob = new Blob([asArrayBufferView(bytes)], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

export async function extractEmbeddedFile(documentId: string, name: string) {
  const bytes = await getEmbeddedFileBytes(documentId, name)
  if (bytes) downloadBytes(bytes, name)
}

export async function addEmbeddedFile(documentId: string, file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer())
  await runTransform(documentId, `Embed file ${file.name}`, async (pdfDoc) => {
    await pdfDoc.attach(bytes, file.name, {
      mimeType: file.type || 'application/octet-stream',
      description: `Embedded via PDF Studio on ${new Date().toLocaleString()}`,
    })
  })
}

export async function deleteEmbeddedFile(documentId: string, name: string) {
  const existing = await listEmbeddedFiles(documentId)
  const keep: Array<{ name: string; bytes: Uint8Array; mime: string }> = []
  for (const entry of existing) {
    if (entry.name === name) continue
    const bytes = await getEmbeddedFileBytes(documentId, entry.name)
    if (bytes) keep.push({ name: entry.name, bytes, mime: entry.mimeType ?? 'application/octet-stream' })
  }
  await runTransform(documentId, `Remove attachment ${name}`, async (pdfDoc) => {
    const namesDict = pdfDoc.catalog.lookupMaybe(PDFName.of('Names'), PDFDict)
    namesDict?.delete(PDFName.of('EmbeddedFiles'))
    for (const k of keep) {
      await pdfDoc.attach(k.bytes, k.name, { mimeType: k.mime })
    }
  })
}
