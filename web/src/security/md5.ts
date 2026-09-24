/**
 * Minimal MD5 implementation (RFC 1321). MD5 is a public cryptographic
 * primitive required by the PDF "Standard Security Handler" (ISO 32000-1
 * §7.6.3) to derive encryption keys -- it is not itself used here for any
 * security guarantee beyond what the PDF spec mandates. Operates on and
 * returns raw bytes so it composes directly with the RC4 cipher below.
 */

function rotl(x: number, c: number): number {
  return (x << c) | (x >>> (32 - c))
}

const S = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4,
  11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
]

const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0)

export function md5(message: Uint8Array): Uint8Array {
  const originalLength = message.length
  const bitLength = originalLength * 8

  let newLength = originalLength + 1
  while (newLength % 64 !== 56) newLength++
  const padded = new Uint8Array(newLength + 8)
  padded.set(message)
  padded[originalLength] = 0x80
  const view = new DataView(padded.buffer)
  view.setUint32(newLength, bitLength >>> 0, true)
  view.setUint32(newLength + 4, Math.floor(bitLength / 2 ** 32) >>> 0, true)

  let a0 = 0x67452301
  let b0 = 0xefcdab89
  let c0 = 0x98badcfe
  let d0 = 0x10325476

  const M = new Uint32Array(16)
  for (let chunkStart = 0; chunkStart < padded.length; chunkStart += 64) {
    for (let i = 0; i < 16; i++) {
      M[i] = view.getUint32(chunkStart + i * 4, true)
    }

    let a = a0
    let b = b0
    let c = c0
    let d = d0

    for (let i = 0; i < 64; i++) {
      let f = 0
      let g = 0
      if (i < 16) {
        f = (b & c) | (~b & d)
        g = i
      } else if (i < 32) {
        f = (d & b) | (~d & c)
        g = (5 * i + 1) % 16
      } else if (i < 48) {
        f = b ^ c ^ d
        g = (3 * i + 5) % 16
      } else {
        f = c ^ (b | ~d)
        g = (7 * i) % 16
      }
      f = (f + a + K[i] + M[g]) >>> 0
      a = d
      d = c
      c = b
      b = (b + rotl(f, S[i])) >>> 0
    }

    a0 = (a0 + a) >>> 0
    b0 = (b0 + b) >>> 0
    c0 = (c0 + c) >>> 0
    d0 = (d0 + d) >>> 0
  }

  const out = new Uint8Array(16)
  const outView = new DataView(out.buffer)
  outView.setUint32(0, a0, true)
  outView.setUint32(4, b0, true)
  outView.setUint32(8, c0, true)
  outView.setUint32(12, d0, true)
  return out
}
