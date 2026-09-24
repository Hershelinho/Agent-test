import { useState } from 'react'
import type {
  Annotation,
  FreehandAnnotation,
  ImageAnnotation,
  NoteAnnotation,
  RedactionAnnotation,
  ShapeAnnotation,
  SignatureAnnotation,
  StampAnnotation,
  TextBoxAnnotation,
  TextMarkupAnnotation,
} from '@/types/annotation'
import { runUpdateAnnotation } from '@/annotations/commands'

function svgWrap(width: number, height: number, children: React.ReactNode) {
  return (
    <svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
      {children}
    </svg>
  )
}

export function TextMarkupView({ a }: { a: TextMarkupAnnotation }) {
  const style: React.CSSProperties = { position: 'absolute', inset: 0 }
  if (a.type === 'highlight') {
    return <div style={{ ...style, background: a.color, opacity: a.opacity, mixBlendMode: 'multiply' }} />
  }
  const lineStyle: React.CSSProperties =
    a.type === 'underline'
      ? { position: 'absolute', left: 0, right: 0, bottom: 1, height: 2, background: a.color }
      : { position: 'absolute', left: 0, right: 0, top: '50%', height: 2, background: a.color }
  return <div style={lineStyle} />
}

export function ShapeView({ a }: { a: ShapeAnnotation }) {
  const stroke = a.color
  if (a.type === 'rectangle') {
    return svgWrap(
      a.width,
      a.height,
      <rect
        x={a.strokeWidth / 2}
        y={a.strokeWidth / 2}
        width={Math.max(0, a.width - a.strokeWidth)}
        height={Math.max(0, a.height - a.strokeWidth)}
        stroke={stroke}
        strokeWidth={a.strokeWidth}
        fill={a.fill ?? 'none'}
      />,
    )
  }
  if (a.type === 'circle') {
    return svgWrap(
      a.width,
      a.height,
      <ellipse
        cx={a.width / 2}
        cy={a.height / 2}
        rx={Math.max(0, a.width / 2 - a.strokeWidth)}
        ry={Math.max(0, a.height / 2 - a.strokeWidth)}
        stroke={stroke}
        strokeWidth={a.strokeWidth}
        fill={a.fill ?? 'none'}
      />,
    )
  }
  if (a.type === 'line' || a.type === 'arrow') {
    const markerId = `arrow-${a.id}`
    return svgWrap(
      a.width,
      a.height,
      <>
        {a.type === 'arrow' && (
          <defs>
            <marker id={markerId} markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
              <path d="M0,0 L8,4 L0,8 Z" fill={stroke} />
            </marker>
          </defs>
        )}
        <line
          x1={0}
          y1={a.height}
          x2={a.width}
          y2={0}
          stroke={stroke}
          strokeWidth={a.strokeWidth}
          markerEnd={a.type === 'arrow' ? `url(#${markerId})` : undefined}
        />
      </>,
    )
  }
  return null
}

export function FreehandView({ a }: { a: FreehandAnnotation }) {
  if (a.points.length < 2) return null
  const path = a.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ')
  return svgWrap(
    a.width,
    a.height,
    <path d={path} stroke={a.color} strokeWidth={a.strokeWidth} fill="none" strokeLinecap="round" strokeLinejoin="round" />,
  )
}

export function StampView({ a }: { a: StampAnnotation }) {
  return (
    <div
      className="flex h-full w-full items-center justify-center rounded border-2 text-center font-bold uppercase"
      style={{ borderColor: a.color, color: a.color, fontSize: Math.max(10, a.height * 0.35) }}
    >
      {a.label}
    </div>
  )
}

export function ImageView({ a }: { a: ImageAnnotation | SignatureAnnotation }) {
  return <img src={a.imageDataUrl} alt="" className="h-full w-full select-none object-contain" draggable={false} />
}

export function RedactionView({ a }: { a: RedactionAnnotation }) {
  return (
    <div
      className="flex h-full w-full items-center justify-center text-[10px] text-white/70"
      style={{ background: a.applied ? a.fillColor : `${a.fillColor}cc`, border: a.applied ? undefined : '1px dashed #fff' }}
    >
      {!a.applied && 'Redaction (pending)'}
    </div>
  )
}

export function TextBoxView({ a, documentId, editable }: { a: TextBoxAnnotation; documentId: string; editable: boolean }) {
  const [editing, setEditing] = useState(false)
  return (
    <div
      role="textbox"
      aria-multiline
      tabIndex={0}
      contentEditable={editing && editable}
      suppressContentEditableWarning
      onDoubleClick={() => editable && setEditing(true)}
      onBlur={(e) => {
        setEditing(false)
        const text = e.currentTarget.innerText
        if (text !== a.text) runUpdateAnnotation(documentId, a, { text }, 'Edit text')
      }}
      className="h-full w-full whitespace-pre-wrap outline-none"
      style={{
        fontFamily: a.fontFamily,
        fontSize: a.fontSize,
        fontWeight: a.bold ? 700 : 400,
        fontStyle: a.italic ? 'italic' : 'normal',
        textDecoration: a.underline ? 'underline' : 'none',
        textAlign: a.align,
        lineHeight: a.lineHeight,
        color: a.color,
        background: a.backgroundColor ?? 'transparent',
        padding: 2,
        cursor: editing ? 'text' : undefined,
      }}
    >
      {a.text}
    </div>
  )
}

export function NoteView({ a }: { a: NoteAnnotation }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative h-full w-full">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          setOpen((o) => !o)
        }}
        className="flex h-full w-full items-center justify-center rounded shadow"
        style={{ background: a.color }}
        title={a.text}
      >
        💬
      </button>
      {open && (
        <div className="absolute left-full top-0 z-20 ml-2 w-56 rounded border border-gray-300 bg-white p-2 text-xs text-gray-800 shadow-lg">
          {a.text || <span className="italic text-gray-400">Empty note</span>}
        </div>
      )}
    </div>
  )
}

export function renderAnnotationBody(a: Annotation, documentId: string, editable: boolean) {
  switch (a.type) {
    case 'highlight':
    case 'underline':
    case 'strikethrough':
      return <TextMarkupView a={a} />
    case 'rectangle':
    case 'circle':
    case 'line':
    case 'arrow':
      return <ShapeView a={a} />
    case 'freehand':
      return <FreehandView a={a} />
    case 'stamp':
      return <StampView a={a} />
    case 'image':
    case 'signature':
      return <ImageView a={a} />
    case 'redaction':
      return <RedactionView a={a} />
    case 'textbox':
      return <TextBoxView a={a} documentId={documentId} editable={editable} />
    case 'note':
      return <NoteView a={a} />
    default:
      return null
  }
}
