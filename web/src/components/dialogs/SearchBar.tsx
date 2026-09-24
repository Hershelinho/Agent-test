import { useState } from 'react'
import { X, ChevronUp, ChevronDown, CaseSensitive, WholeWord, Regex as RegexIcon } from 'lucide-react'
import { useUiStore } from '@/state/uiStore'
import { useSearchStore } from '@/state/searchStore'
import { useDocumentsStore } from '@/state/documentsStore'
import { v4 as uuid } from 'uuid'
import { runAddAnnotation } from '@/annotations/commands'
import type { TextBoxAnnotation } from '@/types/annotation'

export default function SearchBar() {
  const searchOpen = useUiStore((s) => s.searchOpen)
  const setSearchOpen = useUiStore((s) => s.setSearchOpen)
  const query = useUiStore((s) => s.searchQuery)
  const setQuery = useUiStore((s) => s.setSearchQuery)
  const caseSensitive = useUiStore((s) => s.searchCaseSensitive)
  const toggleCaseSensitive = useUiStore((s) => s.toggleSearchCaseSensitive)
  const wholeWord = useUiStore((s) => s.searchWholeWord)
  const toggleWholeWord = useUiStore((s) => s.toggleSearchWholeWord)
  const regex = useUiStore((s) => s.searchRegex)
  const toggleRegex = useUiStore((s) => s.toggleSearchRegex)
  const matches = useSearchStore((s) => s.matches)
  const activeMatchIndex = useSearchStore((s) => s.activeMatchIndex)
  const next = useSearchStore((s) => s.next)
  const prev = useSearchStore((s) => s.prev)
  const loading = useSearchStore((s) => s.loading)
  const doc = useDocumentsStore((s) => s.documents.find((d) => d.id === s.activeDocumentId))
  const [showReplace, setShowReplace] = useState(false)
  const [replacement, setReplacement] = useState('')

  if (!searchOpen) return null

  const replaceAll = () => {
    if (!doc) return
    for (const m of matches) {
      const rect = m.rects[0]
      const fontSize = Math.max(6, rect.height * 0.75)
      const annotation: TextBoxAnnotation = {
        id: uuid(),
        type: 'textbox',
        pageIndex: m.pageIndex,
        x: rect.x,
        y: rect.y,
        width: Math.max(rect.width * 1.4, replacement.length * fontSize * 0.55),
        height: rect.height,
        rotationDeg: 0,
        color: '#111827',
        opacity: 1,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        text: replacement,
        fontFamily: 'Inter, sans-serif',
        fontSize,
        bold: false,
        italic: false,
        underline: false,
        align: 'left',
        lineHeight: 1.1,
        backgroundColor: '#ffffff',
      }
      runAddAnnotation(doc.id, annotation)
    }
  }

  return (
    <div className="absolute right-3 top-2 z-30 flex flex-col gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-2 shadow-lg">
      <div className="flex items-center gap-1">
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setSearchOpen(false)
            if (e.key === 'Enter') (e.shiftKey ? prev() : next())
          }}
          placeholder="Im Dokument suchen…"
          className="w-56 rounded border border-[var(--color-border)] bg-transparent px-2 py-1 text-sm outline-none"
        />
        <button onClick={toggleCaseSensitive} title="Groß-/Kleinschreibung" className={`rounded p-1.5 ${caseSensitive ? 'bg-[var(--color-accent)]/15 text-[var(--color-accent)]' : 'hover:bg-[var(--color-surface-alt)]'}`}>
          <CaseSensitive size={14} />
        </button>
        <button onClick={toggleWholeWord} title="Ganzes Wort" className={`rounded p-1.5 ${wholeWord ? 'bg-[var(--color-accent)]/15 text-[var(--color-accent)]' : 'hover:bg-[var(--color-surface-alt)]'}`}>
          <WholeWord size={14} />
        </button>
        <button onClick={toggleRegex} title="Regulärer Ausdruck" className={`rounded p-1.5 ${regex ? 'bg-[var(--color-accent)]/15 text-[var(--color-accent)]' : 'hover:bg-[var(--color-surface-alt)]'}`}>
          <RegexIcon size={14} />
        </button>
        <span className="w-16 text-center text-xs text-[var(--color-text-muted)]">
          {loading ? '…' : matches.length > 0 ? `${(activeMatchIndex ?? 0) + 1}/${matches.length}` : '0/0'}
        </span>
        <button onClick={prev} disabled={matches.length === 0} className="rounded p-1.5 hover:bg-[var(--color-surface-alt)] disabled:opacity-30">
          <ChevronUp size={14} />
        </button>
        <button onClick={next} disabled={matches.length === 0} className="rounded p-1.5 hover:bg-[var(--color-surface-alt)] disabled:opacity-30">
          <ChevronDown size={14} />
        </button>
        <button onClick={() => setShowReplace((v) => !v)} className="rounded px-2 py-1 text-xs hover:bg-[var(--color-surface-alt)]">
          Ersetzen
        </button>
        <button onClick={() => setSearchOpen(false)} className="rounded p-1.5 hover:bg-[var(--color-surface-alt)]">
          <X size={14} />
        </button>
      </div>
      {showReplace && (
        <div className="flex items-center gap-1">
          <input
            value={replacement}
            onChange={(e) => setReplacement(e.target.value)}
            placeholder="Ersetzen durch…"
            className="w-56 rounded border border-[var(--color-border)] bg-transparent px-2 py-1 text-sm outline-none"
          />
          <button
            disabled={matches.length === 0}
            onClick={replaceAll}
            className="rounded bg-[var(--color-accent)] px-2 py-1 text-xs text-[var(--color-accent-contrast)] disabled:opacity-40"
          >
            Alle ersetzen ({matches.length})
          </button>
        </div>
      )}
    </div>
  )
}
