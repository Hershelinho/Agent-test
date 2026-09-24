import { describe, expect, it } from 'vitest'
import { rc4 } from './rc4'

function hex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}
function utf8(s: string): Uint8Array {
  return new TextEncoder().encode(s)
}

describe('rc4', () => {
  // Well-known test vector (Wikipedia / eSTREAM test vectors).
  it('matches the "Key"/"Plaintext" test vector', () => {
    const key = utf8('Key')
    const plaintext = utf8('Plaintext')
    expect(hex(rc4(key, plaintext))).toBe('bbf316e8d940af0ad3')
  })

  it('is its own inverse (symmetric stream cipher)', () => {
    const key = utf8('a-secret-key')
    const plaintext = utf8('The quick brown fox jumps over the lazy dog')
    const ciphertext = rc4(key, plaintext)
    const roundTrip = rc4(key, ciphertext)
    expect(new TextDecoder().decode(roundTrip)).toBe('The quick brown fox jumps over the lazy dog')
  })
})
