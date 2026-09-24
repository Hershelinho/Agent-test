import { useState } from 'react'
import { Plus, Trash2, ChevronRight, ChevronDown, Pencil } from 'lucide-react'
import { useDocumentsStore } from '@/state/documentsStore'
import { useUiStore } from '@/state/uiStore'
import { addNode, removeNode, renameNode } from '@/pdf/bookmarks'
import type { PdfOutlineNode } from '@/types/document'

function Node({
  node,
  depth,
  documentId,
  onAddChild,
  onDelete,
}: {
  node: PdfOutlineNode
  depth: number
  documentId: string
  onAddChild: (parentId: string) => void
  onDelete: (id: string) => void
}) {
  const [expanded, setExpanded] = useState(true)
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(node.title)
  const updateDocument = useDocumentsStore((s) => s.updateDocument)
  const doc = useDocumentsStore((s) => s.documents.find((d) => d.id === documentId))
  const goToPage = useUiStore((s) => s.goToPage)

  const commitRename = () => {
    setEditing(false)
    if (!doc || title === node.title) return
    updateDocument(documentId, { outline: renameNode(doc.outline, node.id, title) })
  }

  return (
    <div>
      <div
        className="group flex items-center gap-1 rounded px-1 py-1 text-sm hover:bg-[var(--color-surface-alt)]"
        style={{ paddingLeft: depth * 14 + 4 }}
      >
        {node.children.length > 0 ? (
          <button onClick={() => setExpanded((v) => !v)} className="shrink-0">
            {expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          </button>
        ) : (
          <span className="w-[13px] shrink-0" />
        )}
        {editing ? (
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => e.key === 'Enter' && commitRename()}
            className="flex-1 rounded border border-[var(--color-accent)] bg-transparent px-1 text-sm outline-none"
          />
        ) : (
          <button
            className="flex-1 truncate text-left"
            onClick={() => node.pageIndex != null && goToPage(node.pageIndex + 1)}
            title={node.title}
          >
            {node.title}
          </button>
        )}
        <div className="flex shrink-0 gap-0.5 opacity-0 group-hover:opacity-100">
          <button onClick={() => setEditing(true)} title="Umbenennen" className="rounded p-0.5 hover:bg-black/10">
            <Pencil size={12} />
          </button>
          <button onClick={() => onAddChild(node.id)} title="Untereintrag hinzufügen" className="rounded p-0.5 hover:bg-black/10">
            <Plus size={12} />
          </button>
          <button onClick={() => onDelete(node.id)} title="Löschen" className="rounded p-0.5 hover:bg-black/10">
            <Trash2 size={12} />
          </button>
        </div>
      </div>
      {expanded &&
        node.children.map((child) => (
          <Node key={child.id} node={child} depth={depth + 1} documentId={documentId} onAddChild={onAddChild} onDelete={onDelete} />
        ))}
    </div>
  )
}

export default function BookmarksPanel() {
  const doc = useDocumentsStore((s) => s.documents.find((d) => d.id === s.activeDocumentId))
  const updateDocument = useDocumentsStore((s) => s.updateDocument)
  const currentPage = useUiStore((s) => s.currentPage)

  if (!doc) return <div className="p-4 text-xs text-[var(--color-text-muted)]">Kein Dokument geöffnet.</div>

  const addRoot = () => {
    updateDocument(doc.id, { outline: addNode(doc.outline, null, `Lesezeichen Seite ${currentPage}`, currentPage - 1) })
  }
  const addChild = (parentId: string) => {
    updateDocument(doc.id, { outline: addNode(doc.outline, parentId, `Lesezeichen Seite ${currentPage}`, currentPage - 1) })
  }
  const del = (id: string) => {
    updateDocument(doc.id, { outline: removeNode(doc.outline, id) })
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-[var(--color-border)] px-2 py-1.5">
        <span className="text-xs font-medium text-[var(--color-text-muted)]">Lesezeichen</span>
        <button onClick={addRoot} title="Lesezeichen für aktuelle Seite hinzufügen" className="rounded p-1 hover:bg-[var(--color-surface-alt)]">
          <Plus size={14} />
        </button>
      </div>
      <div className="scrollbar-thin flex-1 overflow-y-auto p-1">
        {doc.outline.length === 0 ? (
          <div className="p-3 text-xs text-[var(--color-text-muted)]">Keine Lesezeichen. Klicke auf + um eines hinzuzufügen.</div>
        ) : (
          doc.outline.map((n) => <Node key={n.id} node={n} depth={0} documentId={doc.id} onAddChild={addChild} onDelete={del} />)
        )}
      </div>
    </div>
  )
}
