import type { PdfjsDocumentProxy } from './pdfjs'
import type { SearchMatch } from '@/types/document'

export interface SearchOptions {
  caseSensitive?: boolean
  wholeWord?: boolean
  regex?: boolean
}

function buildMatcher(query: string, opts: SearchOptions): RegExp | null {
  if (!query) return null
  try {
    const flags = opts.caseSensitive ? 'g' : 'gi'
    if (opts.regex) return new RegExp(query, flags)
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const pattern = opts.wholeWord ? `\\b${escaped}\\b` : escaped
    return new RegExp(pattern, flags)
  } catch {
    return null
  }
}

/** Search a single page's text content, returning match rects in PDF user space. */
export async function searchPage(
  proxy: PdfjsDocumentProxy,
  pageIndex: number,
  query: string,
  opts: SearchOptions,
): Promise<SearchMatch[]> {
  const matcher = buildMatcher(query, opts)
  if (!matcher) return []

  const page = await proxy.getPage(pageIndex + 1)
  const textContent = await page.getTextContent()
  const viewport = page.getViewport({ scale: 1 })

  const matches: SearchMatch[] = []
  let matchIndex = 0

  for (const item of textContent.items) {
    if (!('str' in item) || !item.str) continue
    const str = item.str
    matcher.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = matcher.exec(str))) {
      if (m[0].length === 0) {
        matcher.lastIndex++
        continue
      }
      const transform = item.transform
      const fontHeight = Math.hypot(transform[2], transform[3])
      const charWidth = item.width / Math.max(str.length, 1)
      const startX = transform[4] + m.index * charWidth
      const rectWidthPdf = m[0].length * charWidth
      // transform is in PDF space with origin bottom-left; convert to top-left based rect
      const xTop = startX
      const yTop = viewport.height - transform[5] - fontHeight
      matches.push({
        pageIndex,
        matchIndex: matchIndex++,
        text: m[0],
        rects: [{ x: xTop, y: yTop, width: rectWidthPdf, height: fontHeight * 1.15 }],
      })
    }
  }

  return matches
}

export async function searchDocument(
  proxy: PdfjsDocumentProxy,
  query: string,
  opts: SearchOptions,
  onProgress?: (pagesSearched: number, totalPages: number) => void,
): Promise<SearchMatch[]> {
  const all: SearchMatch[] = []
  for (let i = 0; i < proxy.numPages; i++) {
    const matches = await searchPage(proxy, i, query, opts)
    all.push(...matches)
    onProgress?.(i + 1, proxy.numPages)
  }
  return all
}

export async function extractPageText(proxy: PdfjsDocumentProxy, pageIndex: number): Promise<string> {
  const page = await proxy.getPage(pageIndex + 1)
  const textContent = await page.getTextContent()
  return textContent.items.map((item) => ('str' in item ? item.str : '')).join(' ')
}

export async function extractDocumentText(proxy: PdfjsDocumentProxy): Promise<string> {
  const parts: string[] = []
  for (let i = 0; i < proxy.numPages; i++) {
    parts.push(await extractPageText(proxy, i))
  }
  return parts.join('\n\n')
}
