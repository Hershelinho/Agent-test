import type { AiProvider } from '../types.js'
import { localProvider } from './localProvider.js'
import { anthropicProvider } from './anthropicProvider.js'

/**
 * All available providers. Adding a new backend (OpenAI, a local Ollama
 * instance, etc.) means implementing `AiProvider` and registering it here
 * -- nothing else in the request pipeline needs to change.
 */
export const providers: AiProvider[] = [anthropicProvider, localProvider]

export function getActiveProvider(): AiProvider {
  return providers.find((p) => p.descriptor.configured) ?? localProvider
}

export function listProviderDescriptors() {
  return providers.map((p) => p.descriptor)
}
