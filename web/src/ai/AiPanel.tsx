import { useState } from 'react'
import { ShieldAlert, Loader2 } from 'lucide-react'
import { useDocumentsStore } from '@/state/documentsStore'
import { proxyRegistry } from '@/pdf/proxyRegistry'
import { extractDocumentText } from '@/pdf/search'
import { runAiRequest } from './aiClient'
import type { AiTaskKind } from '@/types/ai'

const TASKS: Array<{ kind: AiTaskKind; label: string }> = [
  { kind: 'summarize', label: 'Zusammenfassen' },
  { kind: 'explain', label: 'Dokument erklären' },
  { kind: 'extract-key-points', label: 'Wichtige Punkte' },
  { kind: 'extract-keywords', label: 'Schlüsselbegriffe' },
  { kind: 'extract-entities', label: 'Informationen extrahieren' },
  { kind: 'analyze-contract', label: 'Vertrag analysieren' },
  { kind: 'proofread', label: 'Rechtschreibung prüfen' },
]

export default function AiPanel() {
  const doc = useDocumentsStore((s) => s.documents.find((d) => d.id === s.activeDocumentId))
  const [consent, setConsent] = useState(false)
  const [question, setQuestion] = useState('')
  const [targetLanguage, setTargetLanguage] = useState('Englisch')
  const [loading, setLoading] = useState<AiTaskKind | null>(null)
  const [output, setOutput] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (!doc) return <div className="p-4 text-xs text-[var(--color-text-muted)]">Kein Dokument geöffnet.</div>

  async function run(kind: AiTaskKind, prompt?: string) {
    setError(null)
    setOutput(null)
    setLoading(kind)
    try {
      const proxy = proxyRegistry.get(doc!.id)
      if (!proxy) throw new Error('Dokument nicht bereit')
      const context = await extractDocumentText(proxy)
      const res = await runAiRequest({ kind, context, prompt, targetLanguage })
      setOutput(res.output)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unbekannter Fehler')
    } finally {
      setLoading(null)
    }
  }

  if (!consent) {
    return (
      <div className="p-3 text-xs">
        <div className="mb-3 flex items-start gap-2 rounded border border-amber-400/50 bg-amber-400/10 p-2 text-amber-700">
          <ShieldAlert size={28} className="shrink-0" />
          <p>
            AI-Funktionen senden den <strong>Textinhalt dieses Dokuments</strong> an einen konfigurierten AI-Dienst
            (server-seitig, kein API-Key im Browser). Standardmäßig findet keine Verarbeitung statt, bis du hier
            zustimmst.
          </p>
        </div>
        <button
          onClick={() => setConsent(true)}
          className="w-full rounded bg-[var(--color-accent)] px-3 py-2 font-medium text-[var(--color-accent-contrast)]"
        >
          Verstanden, AI-Funktionen aktivieren
        </button>
      </div>
    )
  }

  return (
    <div className="scrollbar-thin flex h-full flex-col overflow-y-auto p-3 text-xs">
      <div className="mb-3 grid grid-cols-2 gap-1.5">
        {TASKS.map((t) => (
          <button
            key={t.kind}
            disabled={loading !== null}
            onClick={() => run(t.kind)}
            className="flex items-center justify-center gap-1 rounded border border-[var(--color-border)] px-2 py-1.5 hover:bg-[var(--color-surface-alt)] disabled:opacity-50"
          >
            {loading === t.kind && <Loader2 size={12} className="animate-spin" />}
            {t.label}
          </button>
        ))}
      </div>

      <div className="mb-3 flex gap-1">
        <select value={targetLanguage} onChange={(e) => setTargetLanguage(e.target.value)} className="rounded border border-[var(--color-border)] bg-transparent p-1.5">
          {['Englisch', 'Deutsch', 'Französisch', 'Spanisch', 'Italienisch'].map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
        <button
          disabled={loading !== null}
          onClick={() => run('translate')}
          className="flex-1 rounded border border-[var(--color-border)] px-2 py-1.5 hover:bg-[var(--color-surface-alt)] disabled:opacity-50"
        >
          Übersetzen
        </button>
      </div>

      <div className="mb-3 flex gap-1">
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Frage zum Dokument stellen…"
          className="flex-1 rounded border border-[var(--color-border)] bg-transparent p-1.5"
        />
        <button
          disabled={loading !== null || !question.trim()}
          onClick={() => run('ask', question)}
          className="rounded bg-[var(--color-accent)] px-3 py-1.5 text-[var(--color-accent-contrast)] disabled:opacity-50"
        >
          Fragen
        </button>
      </div>

      {error && (
        <div className="mb-3 rounded border border-red-400/50 bg-red-400/10 p-2 text-red-600">
          {error}
          <div className="mt-1 text-[10px] text-[var(--color-text-muted)]">
            Läuft der AI-Backend-Server (server/)? Siehe README für Setup und ANTHROPIC_API_KEY.
          </div>
        </div>
      )}

      {output && <div className="whitespace-pre-wrap rounded border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-2">{output}</div>}
    </div>
  )
}
