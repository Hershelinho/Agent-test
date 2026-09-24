import { create } from 'zustand'
import type { SearchMatch } from '@/types/document'
import { searchDocument } from '@/pdf/search'
import { proxyRegistry } from '@/pdf/proxyRegistry'

interface SearchState {
  matches: SearchMatch[]
  activeMatchIndex: number | null
  loading: boolean
  lastQuery: string

  runSearch: (
    documentId: string,
    query: string,
    opts: { caseSensitive: boolean; wholeWord: boolean; regex: boolean },
  ) => Promise<void>
  next: () => void
  prev: () => void
  clear: () => void
}

export const useSearchStore = create<SearchState>((set) => ({
  matches: [],
  activeMatchIndex: null,
  loading: false,
  lastQuery: '',

  runSearch: async (documentId, query, opts) => {
    if (!query) {
      set({ matches: [], activeMatchIndex: null, lastQuery: '' })
      return
    }
    const proxy = proxyRegistry.get(documentId)
    if (!proxy) return
    set({ loading: true, lastQuery: query })
    const matches = await searchDocument(proxy, query, opts)
    set({ matches, activeMatchIndex: matches.length > 0 ? 0 : null, loading: false })
  },

  next: () =>
    set((s) => ({
      activeMatchIndex: s.matches.length === 0 ? null : ((s.activeMatchIndex ?? -1) + 1) % s.matches.length,
    })),

  prev: () =>
    set((s) => ({
      activeMatchIndex:
        s.matches.length === 0 ? null : ((s.activeMatchIndex ?? 0) - 1 + s.matches.length) % s.matches.length,
    })),

  clear: () => set({ matches: [], activeMatchIndex: null, lastQuery: '' }),
}))
