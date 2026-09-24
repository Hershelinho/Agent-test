import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

export async function makeFixturePdf(dir: string, numPages = 3): Promise<string> {
  mkdirSync(dir, { recursive: true })
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  for (let i = 1; i <= numPages; i++) {
    const page = doc.addPage([595.28, 841.89])
    page.drawText(`Testseite ${i}`, { x: 50, y: 780, size: 24, font, color: rgb(0, 0, 0) })
    page.drawText('Dies ist ein Beispieltext zum Testen von Suche und Auswahl.', { x: 50, y: 700, size: 12, font })
  }
  const bytes = await doc.save()
  const filePath = path.join(dir, 'fixture.pdf')
  writeFileSync(filePath, bytes)
  return filePath
}
