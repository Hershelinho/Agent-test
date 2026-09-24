import { PDFName, type PDFDict, type PDFDocument, type PDFObject, type PDFRef } from 'pdf-lib'
import { v4 as uuid } from 'uuid'
import type { PdfOutlineNode } from '@/types/document'

// -- pure tree helpers used directly by the UI/store --------------------

export function findNode(tree: PdfOutlineNode[], id: string): PdfOutlineNode | null {
  for (const node of tree) {
    if (node.id === id) return node
    const found = findNode(node.children, id)
    if (found) return found
  }
  return null
}

export function removeNode(tree: PdfOutlineNode[], id: string): PdfOutlineNode[] {
  return tree
    .filter((n) => n.id !== id)
    .map((n) => ({ ...n, children: removeNode(n.children, id) }))
}

export function renameNode(tree: PdfOutlineNode[], id: string, title: string): PdfOutlineNode[] {
  return tree.map((n) => (n.id === id ? { ...n, title } : { ...n, children: renameNode(n.children, id, title) }))
}

export function addNode(
  tree: PdfOutlineNode[],
  parentId: string | null,
  title: string,
  pageIndex: number,
): PdfOutlineNode[] {
  const newNode: PdfOutlineNode = { id: uuid(), title, pageIndex, children: [] }
  if (parentId === null) return [...tree, newNode]
  return tree.map((n) =>
    n.id === parentId ? { ...n, children: [...n.children, newNode] } : { ...n, children: addNode(n.children, parentId, title, pageIndex) },
  )
}

/** Serializes our outline tree into the PDF's native /Outlines catalog entry so it survives export. */
export function writeOutlineToPdf(pdfDoc: PDFDocument, outline: PdfOutlineNode[]) {
  const context = pdfDoc.context
  const catalog = pdfDoc.catalog

  if (outline.length === 0) {
    catalog.delete(PDFName.of('Outlines'))
    return
  }

  const pages = pdfDoc.getPages()

  function buildLevel(nodes: PdfOutlineNode[], parentRef: PDFRef): { first: PDFRef; last: PDFRef; count: number } {
    const refs = nodes.map(() => context.nextRef())
    let totalCount = nodes.length

    nodes.forEach((node, i) => {
      const ref = refs[i]
      const dest =
        node.pageIndex != null && pages[node.pageIndex]
          ? [pages[node.pageIndex].ref, PDFName.of('Fit')]
          : undefined

      const dict: Record<string, string | number | PDFObject | PDFObject[]> = {
        Title: node.title,
        Parent: parentRef,
      }
      if (i > 0) dict.Prev = refs[i - 1]
      if (i < refs.length - 1) dict.Next = refs[i + 1]
      if (dest) dict.Dest = dest

      let childCount = 0
      if (node.children.length > 0) {
        const child = buildLevel(node.children, ref)
        dict.First = child.first
        dict.Last = child.last
        dict.Count = child.count
        childCount = child.count
      }

      context.assign(ref, context.obj(dict))
      totalCount += childCount
    })

    return { first: refs[0], last: refs[refs.length - 1], count: totalCount }
  }

  const outlinesRef = context.nextRef()
  const { first, last, count } = buildLevel(outline, outlinesRef)
  const outlinesDict: PDFDict = context.obj({ Type: 'Outlines', First: first, Last: last, Count: count })
  context.assign(outlinesRef, outlinesDict)
  catalog.set(PDFName.of('Outlines'), outlinesRef)
}
