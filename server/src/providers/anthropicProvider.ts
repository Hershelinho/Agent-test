import Anthropic from '@anthropic-ai/sdk'
import type { AiProvider, AiRequest, AiTaskKind } from '../types.js'

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5'
const MAX_CONTEXT_CHARS = 60_000 // keep requests bounded regardless of document size

function buildPrompt(request: AiRequest): string {
  const context = request.context.slice(0, MAX_CONTEXT_CHARS)
  const instructions: Record<AiTaskKind, string> = {
    summarize: 'Fasse das folgende Dokument prägnant in 5 Punkten auf Deutsch zusammen.',
    explain: 'Erkläre, worum es in diesem Dokument geht, verständlich für einen Laien.',
    ask: `Beantworte die folgende Frage ausschließlich auf Basis des Dokuments. Frage: ${request.prompt ?? ''}`,
    'extract-key-points': 'Extrahiere die wichtigsten Punkte des Dokuments als Stichpunktliste.',
    'extract-tables': 'Finde tabellarische Daten im Dokument und gib sie als Markdown-Tabelle(n) aus.',
    'extract-entities': 'Extrahiere wichtige Informationen (Namen, Daten, Beträge, Organisationen) aus dem Dokument als Liste.',
    'analyze-contract': 'Analysiere diesen Vertrag: Parteien, Laufzeit, Kündigungsfristen, Zahlungsbedingungen, ungewöhnliche/riskante Klauseln.',
    rewrite: `Formuliere den folgenden Text um. ${request.prompt ? `Hinweis: ${request.prompt}` : ''}`,
    proofread: 'Prüfe den folgenden Text auf Rechtschreib-, Grammatik- und Stilfehler und liste konkrete Korrekturvorschläge auf.',
    translate: `Übersetze den folgenden Text ins ${request.targetLanguage ?? 'Englische'}.`,
    'extract-keywords': 'Extrahiere die 10-15 wichtigsten Schlüsselbegriffe aus dem Dokument, kommagetrennt.',
  }

  return `${instructions[request.kind]}\n\n--- DOKUMENT ---\n${context}`
}

function createAnthropicProvider(): AiProvider {
  const apiKey = process.env.ANTHROPIC_API_KEY
  const client = apiKey ? new Anthropic({ apiKey }) : null

  return {
    descriptor: {
      id: 'anthropic',
      label: 'Anthropic Claude',
      requiresApiKey: true,
      isLocal: false,
      configured: Boolean(apiKey),
    },
    async run(request: AiRequest): Promise<string> {
      if (!client) {
        throw new Error('ANTHROPIC_API_KEY ist nicht gesetzt.')
      }
      const message = await client.messages.create({
        model: MODEL,
        max_tokens: 1500,
        messages: [{ role: 'user', content: buildPrompt(request) }],
      })
      const textBlock = message.content.find((b) => b.type === 'text')
      return textBlock && 'text' in textBlock ? textBlock.text : ''
    },
  }
}

export const anthropicProvider = createAnthropicProvider()
