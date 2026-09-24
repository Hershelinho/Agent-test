import { describe, expect, it } from 'vitest'
import { splitEvenlyIntoRanges } from './pageOps'

describe('splitEvenlyIntoRanges', () => {
  it('splits every page into its own range when pagesPerFile is 1', () => {
    const ranges = splitEvenlyIntoRanges(5, 1, 'doc')
    expect(ranges).toEqual([
      { from: 0, to: 0, name: 'doc_part1.pdf' },
      { from: 1, to: 1, name: 'doc_part2.pdf' },
      { from: 2, to: 2, name: 'doc_part3.pdf' },
      { from: 3, to: 3, name: 'doc_part4.pdf' },
      { from: 4, to: 4, name: 'doc_part5.pdf' },
    ])
  })

  it('groups pages into fixed-size chunks, with a shorter final chunk', () => {
    const ranges = splitEvenlyIntoRanges(7, 3, 'doc')
    expect(ranges).toEqual([
      { from: 0, to: 2, name: 'doc_part1.pdf' },
      { from: 3, to: 5, name: 'doc_part2.pdf' },
      { from: 6, to: 6, name: 'doc_part3.pdf' },
    ])
  })

  it('returns a single range covering the whole document when pagesPerFile >= numPages', () => {
    const ranges = splitEvenlyIntoRanges(4, 10, 'doc')
    expect(ranges).toEqual([{ from: 0, to: 3, name: 'doc_part1.pdf' }])
  })
})
