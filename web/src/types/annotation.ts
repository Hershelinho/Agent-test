export type AnnotationType =
  | 'highlight'
  | 'underline'
  | 'strikethrough'
  | 'textbox'
  | 'note'
  | 'freehand'
  | 'arrow'
  | 'line'
  | 'rectangle'
  | 'circle'
  | 'stamp'
  | 'image'
  | 'signature'
  | 'redaction'

export interface Point {
  x: number
  y: number
}

export interface BaseAnnotation {
  id: string
  type: AnnotationType
  pageIndex: number
  /** bounding box in unrotated PDF-page point space */
  x: number
  y: number
  width: number
  height: number
  rotationDeg: number
  color: string
  opacity: number
  createdAt: number
  updatedAt: number
  authorEmail?: string
  locked?: boolean
}

export interface TextMarkupAnnotation extends BaseAnnotation {
  type: 'highlight' | 'underline' | 'strikethrough'
  /** quad points covering the marked text runs, relative to page */
  quads: Array<{ x: number; y: number; width: number; height: number }>
}

export interface TextBoxAnnotation extends BaseAnnotation {
  type: 'textbox'
  text: string
  fontFamily: string
  fontSize: number
  bold: boolean
  italic: boolean
  underline: boolean
  align: 'left' | 'center' | 'right' | 'justify'
  lineHeight: number
  backgroundColor?: string
}

export interface NoteAnnotation extends BaseAnnotation {
  type: 'note'
  text: string
  resolved?: boolean
  replies?: Array<{ id: string; text: string; createdAt: number; authorEmail?: string }>
}

export interface FreehandAnnotation extends BaseAnnotation {
  type: 'freehand'
  points: Point[]
  strokeWidth: number
}

export interface ShapeAnnotation extends BaseAnnotation {
  type: 'arrow' | 'line' | 'rectangle' | 'circle'
  strokeWidth: number
  fill?: string
  points?: Point[]
}

export interface StampAnnotation extends BaseAnnotation {
  type: 'stamp'
  label: string
}

export interface ImageAnnotation extends BaseAnnotation {
  type: 'image'
  imageDataUrl: string
}

export interface SignatureAnnotation extends BaseAnnotation {
  type: 'signature'
  imageDataUrl: string
  kind: 'drawn' | 'typed' | 'uploaded-image'
  signerName?: string
  signedAt: number
}

export interface RedactionAnnotation extends BaseAnnotation {
  type: 'redaction'
  applied: boolean
  fillColor: string
}

export type Annotation =
  | TextMarkupAnnotation
  | TextBoxAnnotation
  | NoteAnnotation
  | FreehandAnnotation
  | ShapeAnnotation
  | StampAnnotation
  | ImageAnnotation
  | SignatureAnnotation
  | RedactionAnnotation
