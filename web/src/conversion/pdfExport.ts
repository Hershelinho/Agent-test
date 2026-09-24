import JSZip from 'jszip'
import { Document, Packer, Paragraph, PageBreak } from 'docx'
import { proxyRegistry } from '@/pdf/proxyRegistry'
import { extractPageText } from '@/pdf/search'
import { downloadBytes } from '@/pdf/attachments'
import type { PdfjsDocumentProxy } from '@/pdf/pdfjs'

async function getTextPerPage(proxy: PdfjsDocumentProxy): Promise<string[]> {
  const pages: string[] = []
  for (let i = 0; i < proxy.numPages; i++) pages.push(await extractPageText(proxy, i))
  return pages
}

export async function exportPdfAsText(documentId: string, fileName: string) {
  const proxy = proxyRegistry.get(documentId)
  if (!proxy) return
  const pages = await getTextPerPage(proxy)
  const text = pages.join('\n\n----- Seite Ende -----\n\n')
  downloadBytes(new TextEncoder().encode(text), fileName, 'text/plain')
}

export async function exportPdfAsMarkdown(documentId: string, fileName: string) {
  const proxy = proxyRegistry.get(documentId)
  if (!proxy) return
  const pages = await getTextPerPage(proxy)
  const md = pages.map((p, i) => `## Seite ${i + 1}\n\n${p}`).join('\n\n---\n\n')
  downloadBytes(new TextEncoder().encode(md), fileName, 'text/markdown')
}

export async function exportPdfAsHtml(documentId: string, fileName: string) {
  const proxy = proxyRegistry.get(documentId)
  if (!proxy) return
  const pages = await getTextPerPage(proxy)
  const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!)
  const body = pages.map((p, i) => `<section class="page"><h2>Seite ${i + 1}</h2><pre>${esc(p)}</pre></section>`).join('\n')
  const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>${fileName}</title>
  <style>body{font-family:sans-serif;max-width:800px;margin:2rem auto;padding:0 1rem} pre{white-space:pre-wrap}</style>
  </head><body>${body}</body></html>`
  downloadBytes(new TextEncoder().encode(html), fileName, 'text/html')
}

export async function exportPdfAsDocx(documentId: string, fileName: string) {
  const proxy = proxyRegistry.get(documentId)
  if (!proxy) return
  const pages = await getTextPerPage(proxy)
  const children: Paragraph[] = []
  pages.forEach((pageText, i) => {
    for (const line of pageText.split('\n')) {
      children.push(new Paragraph(line))
    }
    if (i < pages.length - 1) {
      children.push(new Paragraph({ children: [new PageBreak()] }))
    }
  })
  const doc = new Document({ sections: [{ children }] })
  const blob = await Packer.toBlob(doc)
  downloadBytes(new Uint8Array(await blob.arrayBuffer()), fileName, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
}

export async function exportPdfAsImages(documentId: string, fileName: string, format: 'png' | 'jpeg', pageIndices?: number[]) {
  const proxy = proxyRegistry.get(documentId)
  if (!proxy) return
  const indices = pageIndices ?? Array.from({ length: proxy.numPages }, (_, i) => i)
  const zip = new JSZip()

  for (const index of indices) {
    const page = await proxy.getPage(index + 1)
    const viewport = page.getViewport({ scale: 2 })
    const canvas = document.createElement('canvas')
    canvas.width = viewport.width
    canvas.height = viewport.height
    const ctx = canvas.getContext('2d')
    if (!ctx) continue
    await page.render({ canvasContext: ctx, viewport }).promise
    const mime = format === 'png' ? 'image/png' : 'image/jpeg'
    const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, mime, 0.92))
    if (!blob) continue
    zip.file(`page_${index + 1}.${format === 'png' ? 'png' : 'jpg'}`, blob)
  }

  if (indices.length === 1) {
    const only = Object.values(zip.files)[0]
    const blob = await only.async('blob')
    downloadBytes(new Uint8Array(await blob.arrayBuffer()), `${fileName}.${format === 'png' ? 'png' : 'jpg'}`, `image/${format}`)
    return
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' })
  downloadBytes(new Uint8Array(await zipBlob.arrayBuffer()), `${fileName}_images.zip`, 'application/zip')
}
