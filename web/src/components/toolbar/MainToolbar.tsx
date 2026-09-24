import {
  MousePointer2,
  Hand,
  Pencil,
  Type,
  Highlighter,
  Underline,
  Strikethrough,
  PenTool,
  StickyNote,
  Stamp,
  FileSignature,
  Square,
  Circle,
  Minus,
  ArrowRight,
  ImagePlus,
  Eraser,
  Undo2,
  Redo2,
  TextCursorInput,
  CheckSquare,
  CircleDot,
  ChevronDownSquare,
  FormInput,
} from 'lucide-react'
import { useUiStore, type ToolId } from '@/state/uiStore'
import { useDocumentsStore } from '@/state/documentsStore'
import { useAnnotationsStore } from '@/state/annotationsStore'
import { historyManager } from '@/history/historyManager'
import { useHistoryVersion } from '@/history/useHistoryVersion'
import { pickAndInsertImage } from '@/annotations/insertImage'
import { applyRedactions } from '@/pdf/redaction'

interface ToolDef {
  id: ToolId
  icon: typeof MousePointer2
  label: string
}

const TOOLS: Array<ToolDef | 'sep'> = [
  { id: 'select', icon: MousePointer2, label: 'Auswahl (V)' },
  { id: 'hand', icon: Hand, label: 'Hand-Werkzeug' },
  'sep',
  { id: 'edit-text', icon: Pencil, label: 'Text bearbeiten' },
  { id: 'add-text', icon: Type, label: 'Text hinzufügen' },
  'sep',
  { id: 'highlight', icon: Highlighter, label: 'Markieren' },
  { id: 'underline', icon: Underline, label: 'Unterstreichen' },
  { id: 'strikethrough', icon: Strikethrough, label: 'Durchstreichen' },
  { id: 'draw', icon: PenTool, label: 'Freihand zeichnen' },
  { id: 'note', icon: StickyNote, label: 'Notiz' },
  { id: 'stamp', icon: Stamp, label: 'Stempel' },
  'sep',
  { id: 'shape-line', icon: Minus, label: 'Linie' },
  { id: 'shape-arrow', icon: ArrowRight, label: 'Pfeil' },
  { id: 'shape-rect', icon: Square, label: 'Rechteck' },
  { id: 'shape-circle', icon: Circle, label: 'Kreis' },
  'sep',
  { id: 'sign', icon: FileSignature, label: 'Signieren' },
  { id: 'redact', icon: Eraser, label: 'Schwärzen' },
  'sep',
  { id: 'form-text', icon: TextCursorInput, label: 'Formular: Textfeld' },
  { id: 'form-checkbox', icon: CheckSquare, label: 'Formular: Checkbox' },
  { id: 'form-radio', icon: CircleDot, label: 'Formular: Radio Button' },
  { id: 'form-dropdown', icon: ChevronDownSquare, label: 'Formular: Dropdown' },
  { id: 'form-signature', icon: FormInput, label: 'Formular: Signaturfeld' },
]

export default function MainToolbar() {
  const activeTool = useUiStore((s) => s.activeTool)
  const setActiveTool = useUiStore((s) => s.setActiveTool)
  const currentPage = useUiStore((s) => s.currentPage)
  const doc = useDocumentsStore((s) => s.documents.find((d) => d.id === s.activeDocumentId))
  const stack = doc ? historyManager.get(doc.id) : null
  useHistoryVersion(stack)
  const pendingRedactions = useAnnotationsStore((s) =>
    doc ? (s.byDocument[doc.id] ?? []).filter((a) => a.type === 'redaction' && !a.applied).length : 0,
  )

  return (
    <div className="flex h-11 shrink-0 items-center gap-0.5 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-2">
      <button
        disabled={!stack?.canUndo()}
        onClick={() => stack?.undo()}
        title="Rückgängig (Ctrl+Z)"
        className="rounded p-2 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-alt)] disabled:opacity-30"
      >
        <Undo2 size={16} />
      </button>
      <button
        disabled={!stack?.canRedo()}
        onClick={() => stack?.redo()}
        title="Wiederholen (Ctrl+Shift+Z)"
        className="rounded p-2 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-alt)] disabled:opacity-30"
      >
        <Redo2 size={16} />
      </button>
      <div className="mx-1.5 h-6 w-px bg-[var(--color-border)]" />

      {TOOLS.map((t, i) =>
        t === 'sep' ? (
          <div key={i} className="mx-1.5 h-6 w-px bg-[var(--color-border)]" />
        ) : (
          <button
            key={t.id}
            onClick={() => setActiveTool(t.id)}
            title={t.label}
            disabled={!doc}
            className={`rounded p-2 disabled:opacity-30 ${
              activeTool === t.id
                ? 'bg-[var(--color-accent)]/15 text-[var(--color-accent)]'
                : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-alt)]'
            }`}
          >
            <t.icon size={16} />
          </button>
        ),
      )}

      <button
        disabled={!doc}
        onClick={() => doc && pickAndInsertImage(doc.id, currentPage - 1)}
        title="Bild einfügen"
        className="rounded p-2 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-alt)] disabled:opacity-30"
      >
        <ImagePlus size={16} />
      </button>

      {pendingRedactions > 0 && (
        <button
          onClick={() => doc && applyRedactions(doc.id)}
          className="ml-2 flex items-center gap-1.5 rounded bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
          title="Entfernt den Originaltext in den geschwärzten Bereichen dauerhaft"
        >
          Schwärzung anwenden ({pendingRedactions})
        </button>
      )}
    </div>
  )
}
