import { describe, expect, it } from 'vitest'
import { resolvePageSize } from './createDocument'

describe('resolvePageSize', () => {
  it('returns A4 portrait dimensions unchanged', () => {
    const [w, h] = resolvePageSize({ size: 'A4', orientation: 'portrait', marginPt: 40, pageNumbers: false })
    expect(w).toBeCloseTo(595.28)
    expect(h).toBeCloseTo(841.89)
  })

  it('swaps width/height for landscape orientation', () => {
    const [w, h] = resolvePageSize({ size: 'A4', orientation: 'landscape', marginPt: 40, pageNumbers: false })
    expect(w).toBeCloseTo(841.89)
    expect(h).toBeCloseTo(595.28)
  })

  it('honors custom dimensions', () => {
    const [w, h] = resolvePageSize({
      size: 'Custom',
      customWidthPt: 300,
      customHeightPt: 900,
      orientation: 'portrait',
      marginPt: 10,
      pageNumbers: false,
    })
    expect(w).toBe(300)
    expect(h).toBe(900)
  })
})
