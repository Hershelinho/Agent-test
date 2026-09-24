/**
 * TS's DOM lib types `Blob`/`FileSystemWritableFileStream.write` to require an
 * `ArrayBufferView<ArrayBuffer>`, but `Uint8Array`'s `.buffer` is typed as the
 * broader `ArrayBufferLike` (which also covers `SharedArrayBuffer`). Bytes in
 * this app always come from `ArrayBuffer`-backed sources (file reads, pdf-lib
 * `.save()`), so this cast is safe -- it only narrows the TS type, not the
 * runtime value.
 */
export function asArrayBufferView(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  return bytes as Uint8Array<ArrayBuffer>
}
