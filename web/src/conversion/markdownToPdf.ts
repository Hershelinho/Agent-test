import MarkdownIt from 'markdown-it'
import { convertHtmlToPdf } from './htmlToPdf'

const md = new MarkdownIt({ html: false, linkify: true, breaks: true })

const STYLE = `
  font-family: Georgia, 'Times New Roman', serif; font-size: 13px; line-height: 1.5; color: #111;
`
const CONTENT_STYLE = `
  h1{font-size:22px;margin:0 0 12px} h2{font-size:18px;margin:16px 0 8px} h3{font-size:15px;margin:14px 0 6px}
  p{margin:0 0 10px} code{background:#f1f1f1;padding:1px 4px;border-radius:3px;font-family:monospace}
  pre{background:#f1f1f1;padding:8px;border-radius:4px;overflow:hidden}
  blockquote{border-left:3px solid #ccc;margin:8px 0;padding:2px 12px;color:#555}
  ul,ol{margin:0 0 10px 20px} table{border-collapse:collapse;margin-bottom:10px} td,th{border:1px solid #ccc;padding:4px 8px}
`

export async function convertMarkdownToPdf(fileName: string, markdown: string): Promise<string> {
  const bodyHtml = md.render(markdown)
  const html = `<style>${CONTENT_STYLE}</style><div style="${STYLE}">${bodyHtml}</div>`
  return convertHtmlToPdf(html, fileName)
}
