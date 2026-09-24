import { describe, expect, it } from 'vitest'
import { computePermissionsInt } from './standardSecurityHandler'
import { FULL_PERMISSIONS } from '@/types/document'

describe('computePermissionsInt', () => {
  it('sets reserved bits 1-2 to 0 and all other reserved bits to 1 for full permissions', () => {
    const p = computePermissionsInt(FULL_PERMISSIONS)
    // Full permissions should be a negative 32-bit int per the PDF spec (all
    // grantable bits set, reserved bits 1-2 clear).
    expect(p).toBeLessThan(0)
    expect((p >> 0) & 0b11).toBe(0) // bits 1-2 clear
    expect((p >> 2) & 1).toBe(1) // printing bit set
  })

  it('clears the printing bit when printing is disallowed', () => {
    const withPrint = computePermissionsInt(FULL_PERMISSIONS)
    const withoutPrint = computePermissionsInt({ ...FULL_PERMISSIONS, printing: false })
    expect((withPrint >> 2) & 1).toBe(1)
    expect((withoutPrint >> 2) & 1).toBe(0)
  })

  it('clears the copying bit when copying is disallowed', () => {
    const withoutCopy = computePermissionsInt({ ...FULL_PERMISSIONS, copying: false })
    expect((withoutCopy >> 4) & 1).toBe(0)
  })
})
