import { HistoryStack } from './Command'

/** One undo/redo stack per open document. */
class HistoryManager {
  private stacks = new Map<string, HistoryStack>()

  get(documentId: string): HistoryStack {
    let stack = this.stacks.get(documentId)
    if (!stack) {
      stack = new HistoryStack()
      this.stacks.set(documentId, stack)
    }
    return stack
  }

  dispose(documentId: string) {
    this.stacks.get(documentId)?.clear()
    this.stacks.delete(documentId)
  }
}

export const historyManager = new HistoryManager()
