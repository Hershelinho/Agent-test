import { useEffect } from 'react'
import { useUiStore } from '@/state/uiStore'
import { useSearchStore } from '@/state/searchStore'

/** Debounced live search bound to the current document + search UI state. */
export function useSearch(documentId: string | undefined) {
  const query = useUiStore((s) => s.searchQuery)
  const caseSensitive = useUiStore((s) => s.searchCaseSensitive)
  const wholeWord = useUiStore((s) => s.searchWholeWord)
  const regex = useUiStore((s) => s.searchRegex)
  const searchOpen = useUiStore((s) => s.searchOpen)
  const runSearch = useSearchStore((s) => s.runSearch)
  const clear = useSearchStore((s) => s.clear)
  const matches = useSearchStore((s) => s.matches)
  const activeMatchIndex = useSearchStore((s) => s.activeMatchIndex)
  const loading = useSearchStore((s) => s.loading)
  const next = useSearchStore((s) => s.next)
  const prev = useSearchStore((s) => s.prev)

  useEffect(() => {
    if (!documentId || !searchOpen) return
    const handle = setTimeout(() => {
      runSearch(documentId, query, { caseSensitive, wholeWord, regex })
    }, 250)
    return () => clearTimeout(handle)
  }, [documentId, searchOpen, query, caseSensitive, wholeWord, regex, runSearch])

  useEffect(() => {
    if (!searchOpen) clear()
  }, [searchOpen, clear])

  return { matches, activeMatchIndex, loading, next, prev }
}
