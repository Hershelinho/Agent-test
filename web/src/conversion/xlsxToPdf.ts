import ExcelJS from 'exceljs'
import { convertHtmlToPdf } from './htmlToPdf'

function escapeHtml(v: unknown): string {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

/** XLSX -> HTML table per worksheet -> rasterized PDF pages. Formulas are rendered using their last calculated value. */
export async function convertXlsxToPdf(fileName: string, file: File): Promise<string> {
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(await file.arrayBuffer())

  let html = `<style>
    table{border-collapse:collapse;width:100%;margin-bottom:24px;font-family:Arial,sans-serif;font-size:11px}
    td,th{border:1px solid #999;padding:3px 6px;text-align:left}
    h2{font-family:Arial,sans-serif;font-size:14px;margin:0 0 8px}
  </style>`

  workbook.eachSheet((sheet) => {
    html += `<h2>${escapeHtml(sheet.name)}</h2><table>`
    sheet.eachRow((row) => {
      html += '<tr>'
      row.eachCell({ includeEmpty: true }, (cell) => {
        const value = cell.value && typeof cell.value === 'object' && 'result' in cell.value ? (cell.value as { result: unknown }).result : cell.value
        html += `<td>${escapeHtml(value)}</td>`
      })
      html += '</tr>'
    })
    html += '</table>'
  })

  return convertHtmlToPdf(html, fileName, { pageWidthPt: 841.89, pageHeightPt: 595.28 })
}
