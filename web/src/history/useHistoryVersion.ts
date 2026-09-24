import { useSyncExternalStore } from 'react'
import type { HistoryStack } from './Command'

/** Re-renders the calling component whenever the given history stack changes. */
export function useHistoryVersion(stack: HistoryStack | null) {
  return useSyncExternalStore(
    (onChange) => (stack ? stack.subscribe(onChange) : () => {}),
    () => (stack ? `${stack.canUndo()}-${stack.canRedo()}-${stack.peekUndoLabel()}-${stack.peekRedoLabel()}` : 'empty'),
  )
}
