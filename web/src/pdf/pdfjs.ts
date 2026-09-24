import * as pdfjsLib from 'pdfjs-dist'
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.mjs?url'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl

export { pdfjsLib }
export type PdfjsDocumentProxy = pdfjsLib.PDFDocumentProxy
export type PdfjsPageProxy = pdfjsLib.PDFPageProxy
