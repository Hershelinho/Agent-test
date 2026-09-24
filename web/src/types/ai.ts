export type AiTaskKind =
  | 'summarize'
  | 'explain'
  | 'ask'
  | 'extract-key-points'
  | 'extract-tables'
  | 'extract-entities'
  | 'analyze-contract'
  | 'rewrite'
  | 'proofread'
  | 'translate'
  | 'extract-keywords'

export interface AiRequest {
  kind: AiTaskKind
  /** plain text extracted from the document (or selection) sent to the provider */
  context: string
  /** free-form user question, used for 'ask' and 'rewrite' */
  prompt?: string
  targetLanguage?: string
}

export interface AiResponse {
  kind: AiTaskKind
  output: string
  providerId: string
  tookMs: number
}

export interface AiProviderDescriptor {
  id: string
  label: string
  requiresApiKey: boolean
  isLocal: boolean
  configured: boolean
}

/**
 * Provider-agnostic interface. Concrete implementations live in
 * src/ai/providers/*. The frontend never talks to a third-party AI API
 * directly -- requests always go through the local backend proxy
 * (server/) so provider API keys never reach the browser.
 */
export interface AiProvider {
  descriptor: AiProviderDescriptor
  run(request: AiRequest): Promise<AiResponse>
}
