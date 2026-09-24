import mammoth from 'mammoth'
import { convertHtmlToPdf } from './htmlToPdf'

const STYLE = `font-family: 'Calibri', Arial, sans-serif; font-size: 13px; line-height: 1.5; color: #111;`
const CONTENT_STYLE = `
  h1{font-size:20px;margin:0 0 10px} h2{font-size:16px;margin:14px 0 6px} h3{font-size:14px;margin:12px 0 6px}
  p{margin:0 0 8px} table{border-collapse:collapse;margin-bottom:10px;width:100%} td,th{border:1px solid #ccc;padding:4px 8px}
  img{max-width:100%}
`

/** DOCX -> HTML (via mammoth, which maps Word styles/lists/tables/images) -> rasterized PDF pages. */
export async function convertDocxToPdf(fileName: string, file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer()
  const { value: bodyHtml, messages } = await mammoth.convertToHtml({ arrayBuffer })
  if (messages.some((m) => m.type === 'error')) {
    console.warn('DOCX conversion warnings', messages)
  }
  const html = `<style>${CONTENT_STYLE}</style><div style="${STYLE}">${bodyHtml}</div>`
  return convertHtmlToPdf(html, fileName)
}
