import type { AiProvider, AiRequest } from '../types.js'

/**
 * Zero-dependency, no-API-key text processor. Runs entirely on this
 * server (never sends anything further out), so it's always available as
 * a privacy-preserving default -- but it is genuinely limited: extractive
 * summarization / keyword scoring are classic, well-understood techniques
 * that work reasonably well without a language model, while tasks that
 * fundamentally require language understanding (translation, free-form
 * question answering, contract analysis) are honestly reported as
 * unsupported here rather than faked, with a pointer to configure a real
 * LLM provider (see anthropicProvider.ts) instead.
 */

const GERMAN_STOPWORDS = new Set(
  'der die das ein eine einer eines einem einen und oder aber doch auch nur noch schon nicht kein keine für von mit ohne auf in im an am zu zur zum ist sind war waren wird werden hat haben hatte über unter bei nach vor durch als wie so dass dies diese dieser diesem diesen es er sie wir ihr sie ich du man man kann können muss müssen soll sollen'.split(
    ' ',
  ),
)
const ENGLISH_STOPWORDS = new Set(
  'the a an and or but so is are was were be been being of to in on at for with without from by as that this these those it he she they we you i not no do does did have has had will would can could should shall may might must'.split(
    ' ',
  ),
)
const STOPWORDS = new Set([...GERMAN_STOPWORDS, ...ENGLISH_STOPWORDS])

function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ0-9])/)
    .map((s) => s.trim())
    .filter((s) => s.length > 3)
}

function wordFrequencies(text: string): Map<string, number> {
  const freq = new Map<string, number>()
  const words = text.toLowerCase().match(/[a-zäöüß]{3,}/gi) ?? []
  for (const w of words) {
    if (STOPWORDS.has(w)) continue
    freq.set(w, (freq.get(w) ?? 0) + 1)
  }
  return freq
}

function scoreSentences(sentences: string[], freq: Map<string, number>): number[] {
  return sentences.map((s) => {
    const words = s.toLowerCase().match(/[a-zäöüß]{3,}/gi) ?? []
    if (words.length === 0) return 0
    const score = words.reduce((sum, w) => sum + (freq.get(w) ?? 0), 0)
    return score / Math.sqrt(words.length)
  })
}

function topSentences(text: string, count: number): string[] {
  const sentences = splitSentences(text)
  if (sentences.length <= count) return sentences
  const freq = wordFrequencies(text)
  const scores = scoreSentences(sentences, freq)
  const ranked = sentences
    .map((s, i) => ({ s, i, score: scores[i] }))
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .sort((a, b) => a.i - b.i)
  return ranked.map((r) => r.s)
}

function keywords(text: string, count: number): string[] {
  const freq = wordFrequencies(text)
  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, count)
    .map(([w]) => w)
}

const UNSUPPORTED_MESSAGE = (task: string) =>
  `Diese Funktion ("${task}") benötigt echtes Sprachverständnis und ist mit dem lokalen (kostenlosen, ohne API-Key arbeitenden) Modus nicht sinnvoll möglich. ` +
  `Bitte konfiguriere einen echten AI-Provider auf dem Server (z. B. ANTHROPIC_API_KEY setzen), um diese Funktion zu nutzen. ` +
  `Lokal verfügbar: Zusammenfassen, wichtige Punkte, Schlüsselbegriffe, einfache Rechtschreibprüfung.`

async function run(request: AiRequest): Promise<string> {
  const { kind, context } = request

  switch (kind) {
    case 'summarize': {
      const sentences = topSentences(context, 5)
      return sentences.length > 0 ? sentences.join(' ') : 'Kein Text zum Zusammenfassen gefunden.'
    }
    case 'extract-key-points': {
      const sentences = topSentences(context, 6)
      return sentences.map((s) => `• ${s}`).join('\n')
    }
    case 'extract-keywords': {
      const kw = keywords(context, 15)
      return kw.length > 0 ? kw.join(', ') : 'Keine markanten Schlüsselbegriffe gefunden.'
    }
    case 'proofread': {
      const issues: string[] = []
      if (/  +/.test(context)) issues.push('Mehrfache Leerzeichen gefunden.')
      const repeated = context.match(/\b(\w+)\s+\1\b/gi)
      if (repeated) issues.push(`Wiederholte Wörter gefunden: ${[...new Set(repeated)].join(', ')}`)
      if (!/[.!?]$/.test(context.trim())) issues.push('Text endet nicht mit einem Satzzeichen.')
      return issues.length > 0
        ? `Einfache Heuristik-Prüfung (kein echtes Sprachmodell):\n${issues.map((i) => `• ${i}`).join('\n')}`
        : 'Einfache Heuristik-Prüfung: keine offensichtlichen Probleme gefunden. Für eine echte Grammatik-/Stilprüfung bitte einen AI-Provider konfigurieren.'
    }
    case 'explain':
    case 'ask':
    case 'extract-tables':
    case 'extract-entities':
    case 'analyze-contract':
    case 'rewrite':
    case 'translate':
      return UNSUPPORTED_MESSAGE(kind)
    default:
      return UNSUPPORTED_MESSAGE(kind)
  }
}

export const localProvider: AiProvider = {
  descriptor: {
    id: 'local-heuristic',
    label: 'Lokal (ohne API-Key, eingeschränkt)',
    requiresApiKey: false,
    isLocal: true,
    configured: true,
  },
  run,
}
