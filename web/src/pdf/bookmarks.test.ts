import { describe, expect, it } from 'vitest'
import { addNode, findNode, removeNode, renameNode } from './bookmarks'
import type { PdfOutlineNode } from '@/types/document'

describe('bookmark tree helpers', () => {
  it('adds a root-level node', () => {
    const tree = addNode([], null, 'Chapter 1', 0)
    expect(tree).toHaveLength(1)
    expect(tree[0]).toMatchObject({ title: 'Chapter 1', pageIndex: 0, children: [] })
  })

  it('adds a nested child under a given parent', () => {
    let tree = addNode([], null, 'Chapter 1', 0)
    const parentId = tree[0].id
    tree = addNode(tree, parentId, 'Section 1.1', 1)
    expect(tree[0].children).toHaveLength(1)
    expect(tree[0].children[0].title).toBe('Section 1.1')
  })

  it('finds a deeply nested node by id', () => {
    let tree = addNode([], null, 'Chapter 1', 0)
    const parentId = tree[0].id
    tree = addNode(tree, parentId, 'Section 1.1', 1)
    const childId = tree[0].children[0].id
    expect(findNode(tree, childId)?.title).toBe('Section 1.1')
    expect(findNode(tree, 'does-not-exist')).toBeNull()
  })

  it('renames a node without mutating the original tree', () => {
    const original = addNode([], null, 'Old title', 0)
    const renamed = renameNode(original, original[0].id, 'New title')
    expect(original[0].title).toBe('Old title')
    expect(renamed[0].title).toBe('New title')
  })

  it('removes a node wherever it is in the tree, including nested children', () => {
    let tree = addNode([], null, 'Chapter 1', 0)
    const parentId = tree[0].id
    tree = addNode(tree, parentId, 'Section 1.1', 1)
    const childId = tree[0].children[0].id

    const withoutChild = removeNode(tree, childId)
    expect(withoutChild[0].children).toHaveLength(0)

    const withoutParent = removeNode(tree, parentId)
    expect(withoutParent).toHaveLength(0)
  })

  it('leaves unrelated siblings untouched', () => {
    let tree: PdfOutlineNode[] = []
    tree = addNode(tree, null, 'A', 0)
    tree = addNode(tree, null, 'B', 1)
    const idA = tree[0].id
    const afterRemove = removeNode(tree, idA)
    expect(afterRemove).toHaveLength(1)
    expect(afterRemove[0].title).toBe('B')
  })
})
