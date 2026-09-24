/**
 * Core domain types for a PDF document opened in PDF Studio.
 * Kept independent of pdf.js / pdf-lib types so the rendering engine
 * can be swapped without touching application state.
 */

export interface PageSize {
  widthPt: number
  heightPt: number
}

export type PageOrientation = 'portrait' | 'landscape'

export interface PdfPageMeta {
  /** 1-based page index as shown to the user */
  index: number
  size: PageSize
  rotationDeg: 0 | 90 | 180 | 270
  /** thumbnail data URL, generated lazily and cached */
  thumbnailUrl?: string
}

export interface PdfOutlineNode {
  id: string
  title: string
  pageIndex: number | null
  children: PdfOutlineNode[]
}

export interface PdfDocumentInfo {
  title?: string
  author?: string
  subject?: string
  keywords?: string
  creator?: string
  producer?: string
  creationDate?: string
  modificationDate?: string
}

export interface PdfSecurityStatus {
  encrypted: boolean
  hasUserPassword: boolean
  hasOwnerPassword: boolean
  permissions?: PdfPermissions
}

export interface PdfPermissions {
  printing: boolean
  modifying: boolean
  copying: boolean
  annotating: boolean
  fillingForms: boolean
  contentAccessibility: boolean
  documentAssembly: boolean
  highQualityPrinting: boolean
}

export const FULL_PERMISSIONS: PdfPermissions = {
  printing: true,
  modifying: true,
  copying: true,
  annotating: true,
  fillingForms: true,
  contentAccessibility: true,
  documentAssembly: true,
  highQualityPrinting: true,
}

export interface OpenDocument {
  /** stable client-side id, not related to file name */
  id: string
  fileName: string
  fileSizeBytes: number
  /** original bytes, kept for revert / re-export */
  originalBytes: Uint8Array
  /** working copy that all edits mutate; persisted to originalBytes on save */
  workingBytes: Uint8Array
  numPages: number
  pages: PdfPageMeta[]
  outline: PdfOutlineNode[]
  info: PdfDocumentInfo
  security: PdfSecurityStatus
  pdfVersion?: string
  isDirty: boolean
  lastSavedAt?: number
  /** File System Access API handle, when available, for direct save-in-place */
  fileHandle?: FileSystemFileHandle
}

export interface SearchMatch {
  pageIndex: number
  matchIndex: number
  text: string
  /** rects in PDF user space for highlight rendering */
  rects: Array<{ x: number; y: number; width: number; height: number }>
}

export interface DocumentTab {
  documentId: string
  title: string
}
