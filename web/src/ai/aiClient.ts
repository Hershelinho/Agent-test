import type { AiProviderDescriptor, AiRequest, AiResponse } from '@/types/ai'

/**
 * The frontend never talks to a third-party AI API directly and never
 * holds an API key. Every request goes to our own backend (see /server),
 * which injects the provider credentials from environment variables and
 * forwards the call. This keeps the AI layer swappable (see server/ai/
 * providers) without the browser ever learning which provider is used or
 * what its key is.
 */
const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8787'

export async function fetchAiProviders(): Promise<AiProviderDescriptor[]> {
  const res = await fetch(`${API_BASE}/api/ai/providers`)
  if (!res.ok) throw new Error(`Provider-Liste konnte nicht geladen werden (${res.status})`)
  return res.json()
}

export async function runAiRequest(request: AiRequest): Promise<AiResponse> {
  const res = await fetch(`${API_BASE}/api/ai/run`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`AI-Anfrage fehlgeschlagen (${res.status}): ${text}`)
  }
  return res.json()
}
