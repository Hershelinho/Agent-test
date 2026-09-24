import { Bookmark, FileStack, MessageSquare, Paperclip } from 'lucide-react'
import { useUiStore, type LeftPanel } from '@/state/uiStore'
import ThumbnailsPanel from './ThumbnailsPanel'
import BookmarksPanel from './BookmarksPanel'
import CommentsPanel from './CommentsPanel'
import AttachmentsPanel from './AttachmentsPanel'

const TABS: Array<{ id: Exclude<LeftPanel, null>; label: string; icon: typeof Bookmark }> = [
  { id: 'thumbnails', label: 'Seiten', icon: FileStack },
  { id: 'bookmarks', label: 'Lesezeichen', icon: Bookmark },
  { id: 'comments', label: 'Kommentare', icon: MessageSquare },
  { id: 'attachments', label: 'Anhänge', icon: Paperclip },
]

export default function LeftSidebar() {
  const panel = useUiStore((s) => s.leftPanel)
  const setPanel = useUiStore((s) => s.setLeftPanel)

  if (!panel) return null

  return (
    <div className="flex h-full w-72 shrink-0 border-r border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="flex w-11 shrink-0 flex-col items-center gap-1 border-r border-[var(--color-border)] py-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setPanel(panel === t.id ? null : t.id)}
            title={t.label}
            className={`rounded p-2 ${panel === t.id ? 'bg-[var(--color-accent)]/10 text-[var(--color-accent)]' : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-alt)]'}`}
          >
            <t.icon size={16} />
          </button>
        ))}
      </div>
      <div className="min-w-0 flex-1">
        {panel === 'thumbnails' && <ThumbnailsPanel />}
        {panel === 'bookmarks' && <BookmarksPanel />}
        {panel === 'comments' && <CommentsPanel />}
        {panel === 'attachments' && <AttachmentsPanel />}
      </div>
    </div>
  )
}
