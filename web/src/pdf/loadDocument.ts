import { v4 as uuid } from 'uuid'
import { pdfjsLib, type PdfjsDocumentProxy } from './pdfjs'
import type {
  OpenDocument,
  PdfOutlineNode,
  PdfPageMeta,
  PdfPermissions,
  PdfSecurityStatus,
} from '@/types/document'
import { FULL_PERMISSIONS } from '@/types/document'

export interface LoadedDocument {
  meta: OpenDocument
  proxy: PdfjsDocumentProxy
}

async function openWithOptionalPassword(bytes: Uint8Array): Promise<PdfjsDocumentProxy> {
  let password: string | undefined
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await pdfjsLib.getDocument({ data: bytes.slice(), password }).promise
    } catch (err) {
      const isPasswordError =
        err instanceof Error && (err.name === 'PasswordException' || /password/i.test(err.message))
      if (!isPasswordError) throw err
      const entered = window.prompt(
        attempt === 0 ? 'Dieses PDF ist passwortgeschützt. Bitte Passwort eingeben:' : 'Falsches Passwort. Erneut versuchen:',
      )
      if (entered == null) throw err
      password = entered
    }
  }
  throw new Error('Passwort dreimal falsch eingegeben.')
}

function permissionsFromFlags(flags: number[] | null): PdfPermissions {
  if (!flags) return FULL_PERMISSIONS
  const has = (bit: number) => flags.includes(bit)
  return {
    printing: has(pdfjsLib.PermissionFlag.PRINT),
    modifying: has(pdfjsLib.PermissionFlag.MODIFY_CONTENTS),
    copying: has(pdfjsLib.PermissionFlag.COPY),
    annotating: has(pdfjsLib.PermissionFlag.MODIFY_ANNOTATIONS),
    fillingForms: has(pdfjsLib.PermissionFlag.FILL_INTERACTIVE_FORMS),
    contentAccessibility: has(pdfjsLib.PermissionFlag.COPY_FOR_ACCESSIBILITY),
    documentAssembly: has(pdfjsLib.PermissionFlag.ASSEMBLE),
    highQualityPrinting: has(pdfjsLib.PermissionFlag.PRINT_HIGH_QUALITY),
  }
}

async function buildOutline(proxy: PdfjsDocumentProxy): Promise<PdfOutlineNode[]> {
  try {
    const raw = await proxy.getOutline()
    if (!raw) return []
    const resolve = async (
      nodes: Awaited<ReturnType<PdfjsDocumentProxy['getOutline']>>,
    ): Promise<PdfOutlineNode[]> => {
      if (!nodes) return []
      const out: PdfOutlineNode[] = []
      for (const node of nodes) {
        let pageIndex: number | null = null
        try {
          if (node.dest) {
            const dest = typeof node.dest === 'string' ? await proxy.getDestination(node.dest) : node.dest
            if (dest && dest[0] != null) {
              pageIndex = await proxy.getPageIndex(dest[0])
            }
          }
        } catch {
          pageIndex = null
        }
        out.push({
          id: uuid(),
          title: node.title || 'Untitled',
          pageIndex,
          children: await resolve(node.items),
        })
      }
      return out
    }
    return await resolve(raw)
  } catch {
    return []
  }
}

export async function loadPdfDocument(
  fileName: string,
  bytes: Uint8Array,
  fileHandle?: FileSystemFileHandle,
): Promise<LoadedDocument> {
  // pdf.js detaches/transfers the buffer to its worker; keep independent copies
  // for the "original" (revert) and "working" (mutated by pdf-lib) buffers.
  const proxy = await openWithOptionalPassword(bytes)

  const pages: PdfPageMeta[] = []
  for (let i = 1; i <= proxy.numPages; i++) {
    const page = await proxy.getPage(i)
    const viewport = page.getViewport({ scale: 1 })
    pages.push({
      index: i,
      size: { widthPt: viewport.width, heightPt: viewport.height },
      rotationDeg: (page.rotate % 360) as 0 | 90 | 180 | 270,
    })
  }

  const metadata = await proxy.getMetadata().catch(() => null)
  const info = (metadata?.info ?? {}) as Record<string, unknown>

  const permFlags = await proxy.getPermissions().catch(() => null)
  const security: PdfSecurityStatus = {
    encrypted: Boolean(info.IsEncrypted) || permFlags !== null,
    hasUserPassword: Boolean(info.IsEncrypted),
    hasOwnerPassword: Boolean(info.IsEncrypted),
    permissions: permFlags ? permissionsFromFlags(permFlags) : undefined,
  }

  const outline = await buildOutline(proxy)

  const meta: OpenDocument = {
    id: uuid(),
    fileName,
    fileSizeBytes: bytes.byteLength,
    originalBytes: bytes,
    workingBytes: bytes,
    numPages: proxy.numPages,
    pages,
    outline,
    info: {
      title: (info.Title as string) || undefined,
      author: (info.Author as string) || undefined,
      subject: (info.Subject as string) || undefined,
      keywords: (info.Keywords as string) || undefined,
      creator: (info.Creator as string) || undefined,
      producer: (info.Producer as string) || undefined,
      creationDate: (info.CreationDate as string) || undefined,
      modificationDate: (info.ModDate as string) || undefined,
    },
    security,
    pdfVersion: (info.PDFFormatVersion as string) || undefined,
    isDirty: false,
    fileHandle,
  }

  return { meta, proxy }
}
