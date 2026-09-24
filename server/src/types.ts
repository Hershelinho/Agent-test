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
  context: string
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

export interface AiProvider {
  descriptor: AiProviderDescriptor
  run(request: AiRequest): Promise<string>
}
