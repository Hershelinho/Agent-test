import { Info, Settings2, Sparkles } from 'lucide-react'
import { useUiStore, type RightPanel } from '@/state/uiStore'
import PropertiesPanel from './PropertiesPanel'
import DocumentInfoPanel from './DocumentInfoPanel'
import AiPanel from '@/ai/AiPanel'

const TABS: Array<{ id: Exclude<RightPanel, null>; label: string; icon: typeof Info }> = [
  { id: 'properties', label: 'Eigenschaften', icon: Settings2 },
  { id: 'info', label: 'Info', icon: Info },
  { id: 'ai', label: 'AI', icon: Sparkles },
]

export default function RightSidebar() {
  const panel = useUiStore((s) => s.rightPanel)
  const setPanel = useUiStore((s) => s.setRightPanel)

  if (!panel) return null

  return (
    <div className="flex h-full w-80 shrink-0 border-l border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1 border-b border-[var(--color-border)] px-2 py-1.5">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setPanel(t.id)}
              className={`flex items-center gap-1 rounded px-2 py-1 text-xs ${panel === t.id ? 'bg-[var(--color-accent)]/10 text-[var(--color-accent)]' : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-alt)]'}`}
            >
              <t.icon size={13} /> {t.label}
            </button>
          ))}
        </div>
        {panel === 'properties' && <PropertiesPanel />}
        {panel === 'info' && <DocumentInfoPanel />}
        {panel === 'ai' && <AiPanel />}
      </div>
    </div>
  )
}
