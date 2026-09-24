/**
 * Command-pattern undo/redo used across the whole app (page operations,
 * annotations, form fields, metadata edits, ...). Every mutation that
 * should be undoable is expressed as a Command instead of a direct
 * state mutation.
 */
export interface Command {
  /** short label shown in Edit menu, e.g. "Delete page 3" */
  label: string
  do(): void
  undo(): void
  /** optional: merge with the previous command instead of pushing a new one (e.g. text drag) */
  mergeWith?(previous: Command): Command | null
}

export class HistoryStack {
  private undoStack: Command[] = []
  private redoStack: Command[] = []
  private listeners = new Set<() => void>()
  private readonly maxSize: number

  constructor(maxSize = 200) {
    this.maxSize = maxSize
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  private notify() {
    this.listeners.forEach((fn) => fn())
  }

  execute(command: Command) {
    const last = this.undoStack[this.undoStack.length - 1]
    if (last?.mergeWith) {
      const merged = last.mergeWith(command)
      if (merged) {
        command.do()
        this.undoStack[this.undoStack.length - 1] = merged
        this.redoStack = []
        this.notify()
        return
      }
    }
    command.do()
    this.undoStack.push(command)
    if (this.undoStack.length > this.maxSize) this.undoStack.shift()
    this.redoStack = []
    this.notify()
  }

  undo() {
    const cmd = this.undoStack.pop()
    if (!cmd) return
    cmd.undo()
    this.redoStack.push(cmd)
    this.notify()
  }

  redo() {
    const cmd = this.redoStack.pop()
    if (!cmd) return
    cmd.do()
    this.undoStack.push(cmd)
    this.notify()
  }

  canUndo(): boolean {
    return this.undoStack.length > 0
  }

  canRedo(): boolean {
    return this.redoStack.length > 0
  }

  peekUndoLabel(): string | undefined {
    return this.undoStack[this.undoStack.length - 1]?.label
  }

  peekRedoLabel(): string | undefined {
    return this.redoStack[this.redoStack.length - 1]?.label
  }

  clear() {
    this.undoStack = []
    this.redoStack = []
    this.notify()
  }
}
