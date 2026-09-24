import { jsPDF } from 'jspdf'
import html2canvas from 'html2canvas'
import { useDocumentsStore } from '@/state/documentsStore'

export interface HtmlToPdfOptions {
  pageWidthPt?: number
  pageHeightPt?: number
  marginPt?: number
}

const PT_PER_PX = 0.75 // 96dpi CSS px -> 72dpi PDF pt

/**
 * Renders an HTML fragment to one or more PDF pages by rasterizing it with
 * html2canvas and slicing the resulting image across page-sized bands. This
 * is a "best effort" conversion (per spec §10: "so gut wie möglich"): text
 * becomes part of a raster image rather than staying selectable, but
 * layout/CSS fidelity is high since the browser itself does the rendering.
 * A vector-accurate HTML->PDF conversion (selectable text, correct
 * pagination of flow content) is a documented extension point.
 */
export async function convertHtmlToPdf(html: string, fileName: string, options: HtmlToPdfOptions = {}): Promise<string> {
  const pageWidthPt = options.pageWidthPt ?? 595.28
  const pageHeightPt = options.pageHeightPt ?? 841.89
  const marginPt = options.marginPt ?? 40
  const contentWidthPt = pageWidthPt - marginPt * 2

  const container = document.createElement('div')
  container.style.position = 'fixed'
  container.style.left = '-99999px'
  container.style.top = '0'
  container.style.width = `${contentWidthPt / PT_PER_PX}px`
  container.style.background = '#ffffff'
  container.style.padding = '0'
  container.innerHTML = html
  document.body.appendChild(container)

  try {
    const canvas = await html2canvas(container, { scale: 2, backgroundColor: '#ffffff', useCORS: true })
    const pdf = new jsPDF({ unit: 'pt', format: [pageWidthPt, pageHeightPt] })

    const pxPerPt = canvas.width / contentWidthPt
    const pageContentHeightPx = (pageHeightPt - marginPt * 2) * pxPerPt

    let renderedPx = 0
    let first = true
    while (renderedPx < canvas.height) {
      const sliceHeightPx = Math.min(pageContentHeightPx, canvas.height - renderedPx)
      const sliceCanvas = document.createElement('canvas')
      sliceCanvas.width = canvas.width
      sliceCanvas.height = sliceHeightPx
      const ctx = sliceCanvas.getContext('2d')!
      ctx.drawImage(canvas, 0, renderedPx, canvas.width, sliceHeightPx, 0, 0, canvas.width, sliceHeightPx)

      if (!first) pdf.addPage([pageWidthPt, pageHeightPt])
      first = false

      const imgData = sliceCanvas.toDataURL('image/png')
      const sliceHeightPt = sliceHeightPx / pxPerPt
      pdf.addImage(imgData, 'PNG', marginPt, marginPt, contentWidthPt, sliceHeightPt)

      renderedPx += sliceHeightPx
    }

    const bytes = new Uint8Array(pdf.output('arraybuffer'))
    return useDocumentsStore.getState().openBytes(fileName, bytes)
  } finally {
    document.body.removeChild(container)
  }
}
