import { describe, expect, it, vi } from 'vitest'
import { HistoryStack, type Command } from './Command'

function counterCommand(counter: { value: number }, delta: number): Command {
  return {
    label: `add ${delta}`,
    do: () => (counter.value += delta),
    undo: () => (counter.value -= delta),
  }
}

describe('HistoryStack', () => {
  it('applies a command immediately and tracks undo/redo availability', () => {
    const stack = new HistoryStack()
    const counter = { value: 0 }
    expect(stack.canUndo()).toBe(false)

    stack.execute(counterCommand(counter, 5))
    expect(counter.value).toBe(5)
    expect(stack.canUndo()).toBe(true)
    expect(stack.canRedo()).toBe(false)
  })

  it('undoes and redoes in the correct order', () => {
    const stack = new HistoryStack()
    const counter = { value: 0 }
    stack.execute(counterCommand(counter, 5))
    stack.execute(counterCommand(counter, 3))
    expect(counter.value).toBe(8)

    stack.undo()
    expect(counter.value).toBe(5)
    stack.undo()
    expect(counter.value).toBe(0)
    expect(stack.canUndo()).toBe(false)

    stack.redo()
    expect(counter.value).toBe(5)
    stack.redo()
    expect(counter.value).toBe(8)
    expect(stack.canRedo()).toBe(false)
  })

  it('clears the redo stack once a new command is executed after an undo', () => {
    const stack = new HistoryStack()
    const counter = { value: 0 }
    stack.execute(counterCommand(counter, 1))
    stack.undo()
    expect(stack.canRedo()).toBe(true)

    stack.execute(counterCommand(counter, 100))
    expect(stack.canRedo()).toBe(false)
    expect(counter.value).toBe(100)
  })

  it('notifies subscribers on every state change', () => {
    const stack = new HistoryStack()
    const listener = vi.fn()
    stack.subscribe(listener)
    stack.execute(counterCommand({ value: 0 }, 1))
    stack.undo()
    stack.redo()
    expect(listener).toHaveBeenCalledTimes(3)
  })

  it('merges consecutive commands via mergeWith instead of pushing a new undo step', () => {
    const stack = new HistoryStack()
    const counter = { value: 0 }
    const makeMergeable = (delta: number): Command => ({
      label: `set ${delta}`,
      do: () => (counter.value = delta),
      undo: () => (counter.value = 0),
      mergeWith(next) {
        return makeMergeable((next as unknown as { delta: number }).delta ?? delta)
      },
    })

    stack.execute(makeMergeable(1))
    stack.execute(counterCommand(counter, 0)) // any command triggers mergeWith on the previous one
    // Only one physical undo step should exist despite two execute() calls.
    stack.undo()
    expect(stack.canUndo()).toBe(false)
  })
})
