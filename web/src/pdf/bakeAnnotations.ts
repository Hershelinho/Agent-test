import { PDFName, PDFArray, PDFHexString, rgb, StandardFonts, degrees, type PDFDocument, type PDFFont, type PDFPage, type PDFRef, type Color } from 'pdf-lib'
import type { Annotation, NoteAnnotation, TextBoxAnnotation, TextMarkupAnnotation } from '@/types/annotation'

/**
 * Bakes the app's editable annotation overlay into the actual PDF at
 * export time.
 *
 * Text markup (highlight/underline/strikethrough) and sticky notes are
 * written as *real* PDF annotation objects (Highlight/Underline/StrikeOut/
 * Text, ISO 32000-1 §12.5.6) appended to each page's /Annots array, so
 * they stay distinct, interactive objects in Acrobat/any other reader.
 *
 * Everything else (shapes, freehand ink, stamps, images, signatures, text
 * boxes) is flattened directly into the page's content stream via
 * pdf-lib's drawing API. Building fully general appearance streams so
 * *these* also remain editable third-party PDF annotation objects is a
 * larger undertaking (a correct /AP appearance stream per shape) --
 * documented here as the extension point; flattening is the safe,
 * correct-looking, always-working fallback.
 *
 * Coordinate model: annotation (x, y, width, height) are in "natural" PDF
 * page space with origin top-left, y growing downward (see PageView.tsx).
 * PDF drawing/annotation coordinates have origin bottom-left, y growing
 * upward, so every conversion below flips y against the page height.
 */

function hexToRgb01(hex: string): [number, number, number] {
  const m = hex.replace('#', '')
  const r = parseInt(m.substring(0, 2), 16) / 255
  const g = parseInt(m.substring(2, 4), 16) / 255
  const b = parseInt(m.substring(4, 6), 16) / 255
  return [r, g, b]
}

async function embedDataUrlImage(pdfDoc: PDFDocument, dataUrl: string) {
  const isPng = dataUrl.startsWith('data:image/png')
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return isPng ? pdfDoc.embedPng(bytes) : pdfDoc.embedJpg(bytes)
}

function addMarkupAnnotation(pdfDoc: PDFDocument, page: PDFPage, subtype: 'Highlight' | 'Underline' | 'StrikeOut', a: TextMarkupAnnotation) {
  const pageHeight = page.getHeight()
  const [r, g, b] = hexToRgb01(a.color)
  const x0 = a.x
  const x1 = a.x + a.width
  const yTop = pageHeight - a.y
  const yBottom = pageHeight - (a.y + a.height)

  const context = pdfDoc.context
  const dict = context.obj({
    Type: 'Annot',
    Subtype: subtype,
    Rect: [x0, yBottom, x1, yTop],
    QuadPoints: [x0, yTop, x1, yTop, x0, yBottom, x1, yBottom],
    C: [r, g, b],
    CA: a.opacity,
    F: 4,
  })
  const ref = context.register(dict)
  appendAnnotRef(pdfDoc, page, ref)
}

function addTextNoteAnnotation(pdfDoc: PDFDocument, page: PDFPage, a: NoteAnnotation) {
  const pageHeight = page.getHeight()
  const [r, g, b] = hexToRgb01(a.color)
  const context = pdfDoc.context
  const dict = context.obj({
    Type: 'Annot',
    Subtype: 'Text',
    Rect: [a.x, pageHeight - (a.y + a.height), a.x + a.width, pageHeight - a.y],
    Contents: PDFHexString.fromText(a.text || ''),
    C: [r, g, b],
    Name: 'Comment',
    F: 4,
  })
  const ref = context.register(dict)
  appendAnnotRef(pdfDoc, page, ref)
}

function appendAnnotRef(pdfDoc: PDFDocument, page: PDFPage, ref: PDFRef) {
  const context = pdfDoc.context
  const existing = page.node.get(PDFName.of('Annots'))
  const arr = context.lookupMaybe(existing, PDFArray) ?? context.obj([])
  arr.push(ref)
  page.node.set(PDFName.of('Annots'), arr)
}

interface Fonts {
  regular: PDFFont
  bold: PDFFont
  italic: PDFFont
  boldItalic: PDFFont
}

function wrapText(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const lines: string[] = []
  for (const paragraph of text.split('\n')) {
    if (paragraph === '') {
      lines.push('')
      continue
    }
    let line = ''
    for (const word of paragraph.split(' ')) {
      const test = line ? `${line} ${word}` : word
      if (font.widthOfTextAtSize(test, fontSize) > maxWidth && line) {
        lines.push(line)
        line = word
      } else {
        line = test
      }
    }
    lines.push(line)
  }
  return lines
}

function drawTextBox(page: PDFPage, fonts: Fonts, a: TextBoxAnnotation) {
  const pageHeight = page.getHeight()
  const font = a.bold && a.italic ? fonts.boldItalic : a.bold ? fonts.bold : a.italic ? fonts.italic : fonts.regular
  const [r, g, b] = hexToRgb01(a.color)

  if (a.backgroundColor) {
    const [bgR, bgG, bgB] = hexToRgb01(a.backgroundColor)
    page.drawRectangle({
      x: a.x,
      y: pageHeight - (a.y + a.height),
      width: a.width,
      height: a.height,
      color: rgb(bgR, bgG, bgB),
    })
  }

  const lines = wrapText(a.text, font, a.fontSize, a.width)
  const lineHeight = a.fontSize * a.lineHeight
  lines.forEach((line, i) => {
    const lineWidth = font.widthOfTextAtSize(line, a.fontSize)
    let x = a.x
    if (a.align === 'center') x = a.x + (a.width - lineWidth) / 2
    else if (a.align === 'right') x = a.x + a.width - lineWidth
    const yTopOfLine = a.y + i * lineHeight
    const baselineY = pageHeight - yTopOfLine - a.fontSize
    page.drawText(line, { x, y: baselineY, size: a.fontSize, font, color: rgb(r, g, b) })
    if (a.underline) {
      page.drawLine({
        start: { x, y: baselineY - 1 },
        end: { x: x + lineWidth, y: baselineY - 1 },
        thickness: Math.max(1, a.fontSize * 0.05),
        color: rgb(r, g, b),
      })
    }
  })
}

function svgPathFromPoints(points: Array<{ x: number; y: number }>): string {
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')
}

export async function bakeAnnotationsIntoPdf(pdfDoc: PDFDocument, annotations: Annotation[]) {
  const pages = pdfDoc.getPages()
  const fonts: Fonts = {
    regular: await pdfDoc.embedFont(StandardFonts.Helvetica),
    bold: await pdfDoc.embedFont(StandardFonts.HelveticaBold),
    italic: await pdfDoc.embedFont(StandardFonts.HelveticaOblique),
    boldItalic: await pdfDoc.embedFont(StandardFonts.HelveticaBoldOblique),
  }

  for (const a of annotations) {
    const page = pages[a.pageIndex]
    if (!page) continue
    const pageHeight = page.getHeight()
    const colorTuple: Color = rgb(...hexToRgb01(a.color))

    switch (a.type) {
      case 'highlight':
        addMarkupAnnotation(pdfDoc, page, 'Highlight', a)
        break
      case 'underline':
        addMarkupAnnotation(pdfDoc, page, 'Underline', a)
        break
      case 'strikethrough':
        addMarkupAnnotation(pdfDoc, page, 'StrikeOut', a)
        break
      case 'note':
        addTextNoteAnnotation(pdfDoc, page, a)
        break
      case 'textbox':
        drawTextBox(page, fonts, a)
        break
      case 'rectangle':
        page.drawRectangle({
          x: a.x,
          y: pageHeight - (a.y + a.height),
          width: a.width,
          height: a.height,
          borderColor: colorTuple,
          borderWidth: a.strokeWidth,
          color: a.fill ? rgb(...hexToRgb01(a.fill)) : undefined,
          opacity: a.opacity,
        })
        break
      case 'circle':
        page.drawEllipse({
          x: a.x + a.width / 2,
          y: pageHeight - (a.y + a.height / 2),
          xScale: a.width / 2,
          yScale: a.height / 2,
          borderColor: colorTuple,
          borderWidth: a.strokeWidth,
          color: a.fill ? rgb(...hexToRgb01(a.fill)) : undefined,
          opacity: a.opacity,
        })
        break
      case 'line':
        page.drawLine({
          start: { x: a.x, y: pageHeight - (a.y + a.height) },
          end: { x: a.x + a.width, y: pageHeight - a.y },
          thickness: a.strokeWidth,
          color: colorTuple,
          opacity: a.opacity,
        })
        break
      case 'arrow': {
        const start = { x: a.x, y: pageHeight - (a.y + a.height) }
        const end = { x: a.x + a.width, y: pageHeight - a.y }
        page.drawLine({ start, end, thickness: a.strokeWidth, color: colorTuple, opacity: a.opacity })
        const angle = Math.atan2(end.y - start.y, end.x - start.x)
        const headLen = Math.max(8, a.strokeWidth * 4)
        const p1 = { x: end.x - headLen * Math.cos(angle - Math.PI / 7), y: end.y - headLen * Math.sin(angle - Math.PI / 7) }
        const p2 = { x: end.x - headLen * Math.cos(angle + Math.PI / 7), y: end.y - headLen * Math.sin(angle + Math.PI / 7) }
        page.drawSvgPath(`M ${end.x} ${end.y} L ${p1.x} ${p1.y} L ${p2.x} ${p2.y} Z`, {
          x: 0,
          y: pageHeight,
          scale: 1,
          color: colorTuple,
          borderWidth: 0,
        })
        break
      }
      case 'freehand': {
        const path = svgPathFromPoints(a.points)
        page.drawSvgPath(path, {
          x: a.x,
          y: pageHeight - a.y,
          borderColor: colorTuple,
          borderWidth: a.strokeWidth,
          scale: 1,
        })
        break
      }
      case 'stamp':
        page.drawRectangle({
          x: a.x,
          y: pageHeight - (a.y + a.height),
          width: a.width,
          height: a.height,
          borderColor: colorTuple,
          borderWidth: 2,
          opacity: a.opacity,
        })
        page.drawText(a.label, {
          x: a.x + 6,
          y: pageHeight - (a.y + a.height / 2) - 5,
          size: Math.max(8, a.height * 0.3),
          font: fonts.bold,
          color: colorTuple,
        })
        break
      case 'image':
      case 'signature': {
        const img = await embedDataUrlImage(pdfDoc, a.imageDataUrl)
        page.drawImage(img, {
          x: a.x,
          y: pageHeight - (a.y + a.height),
          width: a.width,
          height: a.height,
          rotate: a.rotationDeg ? degrees(a.rotationDeg) : undefined,
          opacity: a.opacity,
        })
        break
      }
      case 'redaction':
        if (!a.applied) {
          page.drawRectangle({
            x: a.x,
            y: pageHeight - (a.y + a.height),
            width: a.width,
            height: a.height,
            color: rgb(...hexToRgb01(a.fillColor)),
          })
        }
        break
    }
  }
}
