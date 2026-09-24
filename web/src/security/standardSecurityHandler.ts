import {
  PDFDict,
  PDFName,
  PDFArray,
  PDFHexString,
  PDFRawStream,
  PDFStream,
  type PDFContext,
  type PDFDocument,
  type PDFObject,
} from 'pdf-lib'
import { md5 } from './md5'
import { rc4 } from './rc4'
import type { PdfPermissions } from '@/types/document'
import { FULL_PERMISSIONS } from '@/types/document'

/**
 * PDF Standard Security Handler, revision 2 (40-bit RC4) as specified in
 * ISO 32000-1 §7.6.3. This is the original, simplest PDF encryption scheme.
 * pdf-lib has no built-in encryption support, so this module implements
 * the published algorithm directly against pdf-lib's low-level object
 * model (PDFContext).
 *
 * Extension point: revisions 3/4/5 (128-bit RC4, AES-128, AES-256) use the
 * same shape of algorithm with a longer key and, for V4/V5, AES-CBC via
 * WebCrypto instead of RC4 -- not implemented here to keep the crypto
 * surface small and auditable, but the object-tree traversal below
 * (`encryptInPlace`) is reusable as-is.
 *
 * Important: the caller MUST save the document with `useObjectStreams:
 * false`. Object streams bundle several indirect objects into one
 * compressed stream keyed by the *object stream's own* object number,
 * which would conflict with the per-object keys this handler already
 * baked into each object's strings -- see saveEncryptedDocument().
 */

const PADDING = new Uint8Array([
  0x28, 0xbf, 0x4e, 0x5e, 0x4e, 0x75, 0x8a, 0x41, 0x64, 0x00, 0x4e, 0x56, 0xff, 0xfa, 0x01, 0x08, 0x2e, 0x2e, 0x00,
  0xb6, 0xd0, 0x68, 0x3e, 0x80, 0x2f, 0x0c, 0xa9, 0xfe, 0x64, 0x53, 0x69, 0x7a,
])

function padPassword(password: string): Uint8Array {
  const bytes = new TextEncoder().encode(password).slice(0, 32)
  const out = new Uint8Array(32)
  out.set(bytes)
  out.set(PADDING.slice(0, 32 - bytes.length), bytes.length)
  return out
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((sum, a) => sum + a.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const a of arrays) {
    out.set(a, offset)
    offset += a.length
  }
  return out
}

export function computePermissionsInt(perms: PdfPermissions): number {
  let bits = 0xffffffff >>> 0
  bits &= ~(1 << 0)
  bits &= ~(1 << 1)
  if (!perms.printing) bits &= ~(1 << 2)
  if (!perms.modifying) bits &= ~(1 << 3)
  if (!perms.copying) bits &= ~(1 << 4)
  if (!perms.annotating) bits &= ~(1 << 5)
  if (!perms.fillingForms) bits &= ~(1 << 8)
  if (!perms.contentAccessibility) bits &= ~(1 << 9)
  if (!perms.documentAssembly) bits &= ~(1 << 10)
  if (!perms.highQualityPrinting) bits &= ~(1 << 11)
  return bits | 0
}

function pValueToBytesLE(p: number): Uint8Array {
  const buf = new ArrayBuffer(4)
  new DataView(buf).setInt32(0, p, true)
  return new Uint8Array(buf)
}

/** Algorithm 3: compute the /O entry. */
function computeOwnerEntry(ownerPassword: string, userPassword: string): Uint8Array {
  const key = md5(padPassword(ownerPassword || userPassword)).slice(0, 5)
  return rc4(key, padPassword(userPassword))
}

/** Algorithm 2: compute the RC4 encryption key from the user password. */
function computeEncryptionKey(userPassword: string, ownerEntry: Uint8Array, p: number, idBytes: Uint8Array): Uint8Array {
  const input = concatBytes(padPassword(userPassword), ownerEntry, pValueToBytesLE(p), idBytes)
  return md5(input).slice(0, 5)
}

/** Algorithm 4 (revision 2): compute the /U entry. */
function computeUserEntry(encryptionKey: Uint8Array): Uint8Array {
  return rc4(encryptionKey, PADDING)
}

/** Algorithm 1: per-object RC4 key. */
function objectKey(encryptionKey: Uint8Array, objectNumber: number, generationNumber: number): Uint8Array {
  const extra = new Uint8Array(5)
  extra[0] = objectNumber & 0xff
  extra[1] = (objectNumber >> 8) & 0xff
  extra[2] = (objectNumber >> 16) & 0xff
  extra[3] = generationNumber & 0xff
  extra[4] = (generationNumber >> 8) & 0xff
  const hash = md5(concatBytes(encryptionKey, extra))
  return hash.slice(0, Math.min(encryptionKey.length + 5, 16))
}

/** Recursively encrypts every literal string found (directly, not through indirect refs) inside `obj`. */
function encryptInPlace(obj: PDFObject, key: Uint8Array, visited: Set<PDFObject>): PDFObject {
  if (obj instanceof PDFHexString) {
    return PDFHexString.of(bytesToHex(rc4(key, obj.asBytes())))
  }
  if (obj instanceof PDFArray) {
    if (visited.has(obj)) return obj
    visited.add(obj)
    for (let i = 0; i < obj.size(); i++) {
      const child = obj.get(i)
      const replaced = encryptInPlace(child, key, visited)
      if (replaced !== child) obj.set(i, replaced)
    }
    return obj
  }
  if (obj instanceof PDFDict) {
    if (visited.has(obj)) return obj
    visited.add(obj)
    for (const [name, value] of obj.entries()) {
      const replaced = encryptInPlace(value, key, visited)
      if (replaced !== value) obj.set(name, replaced)
    }
    return obj
  }
  return obj
}

export interface EncryptOptions {
  userPassword: string
  ownerPassword: string
  permissions: PdfPermissions
}

/** Encrypts every indirect object in-place using RC4-40 (Standard Security Handler R2/V1). */
export function applyStandardEncryption(pdfDoc: PDFDocument, options: EncryptOptions) {
  const context: PDFContext = pdfDoc.context
  const owner = options.ownerPassword || options.userPassword
  const permissionsInt = computePermissionsInt(options.permissions ?? FULL_PERMISSIONS)

  const idSeed = new TextEncoder().encode(`${Date.now()}-${Math.random()}`)
  const idBytes = md5(idSeed)
  const idHex = bytesToHex(idBytes)
  context.trailerInfo.ID = context.obj([PDFHexString.of(idHex), PDFHexString.of(idHex)])

  const oEntry = computeOwnerEntry(owner, options.userPassword)
  const encryptionKey = computeEncryptionKey(options.userPassword, oEntry, permissionsInt, idBytes)
  const uEntry = computeUserEntry(encryptionKey)

  const visited = new Set<PDFObject>()

  for (const [ref, object] of context.enumerateIndirectObjects()) {
    const key = objectKey(encryptionKey, ref.objectNumber, ref.generationNumber)

    if (object instanceof PDFStream) {
      const rawContents = object.getContents()
      const encryptedContents = rc4(key, rawContents)
      const newDict = context.obj({})
      for (const [k, v] of object.dict.entries()) newDict.set(k, v)
      encryptInPlace(newDict, key, visited)
      newDict.set(PDFName.of('Length'), context.obj(encryptedContents.byteLength))
      context.assign(ref, PDFRawStream.of(newDict, encryptedContents))
    } else {
      encryptInPlace(object, key, visited)
    }
  }

  const encryptDict = context.obj({
    Filter: 'Standard',
    V: 1,
    R: 2,
    O: PDFHexString.of(bytesToHex(oEntry)),
    U: PDFHexString.of(bytesToHex(uEntry)),
    P: permissionsInt,
  })
  const encryptRef = context.register(encryptDict)
  context.trailerInfo.Encrypt = encryptRef
}
