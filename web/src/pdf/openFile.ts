import { useDocumentsStore } from '@/state/documentsStore'
import { useToastStore } from '@/state/toastStore'

declare global {
  interface Window {
    showOpenFilePicker?: (options?: {
      multiple?: boolean
      types?: Array<{ description: string; accept: Record<string, string[]> }>
    }) => Promise<FileSystemFileHandle[]>
  }
}

/** Opens one PDF, surfacing a friendly toast instead of crashing on corrupt/unsupported files (§32). */
async function safeOpenBytes(fileName: string, bytes: Uint8Array, fileHandle?: FileSystemFileHandle) {
  try {
    await useDocumentsStore.getState().openBytes(fileName, bytes, fileHandle)
  } catch (err) {
    console.error(`Failed to open "${fileName}"`, err)
    useToastStore
      .getState()
      .push(
        `"${fileName}" konnte nicht geöffnet werden. Die Datei ist möglicherweise beschädigt oder verwendet eine nicht unterstützte PDF-Struktur.`,
        'error',
      )
  }
}

export async function openPdfFilePicker() {
  if (window.showOpenFilePicker) {
    let handles: FileSystemFileHandle[]
    try {
      handles = await window.showOpenFilePicker({
        multiple: true,
        types: [{ description: 'PDF-Dokumente', accept: { 'application/pdf': ['.pdf'] } }],
      })
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      console.warn('File System Access API failed, falling back to <input>', err)
      openPdfViaInput()
      return
    }
    for (const handle of handles) {
      const file = await handle.getFile()
      const bytes = new Uint8Array(await file.arrayBuffer())
      await safeOpenBytes(file.name, bytes, handle)
    }
    return
  }
  openPdfViaInput()
}

function openPdfViaInput() {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = 'application/pdf'
  input.multiple = true
  input.onchange = async () => {
    if (!input.files) return
    for (const file of Array.from(input.files)) {
      const bytes = new Uint8Array(await file.arrayBuffer())
      await safeOpenBytes(file.name, bytes)
    }
  }
  input.click()
}

export async function openDroppedFiles(files: FileList | File[]) {
  for (const file of Array.from(files)) {
    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      const bytes = new Uint8Array(await file.arrayBuffer())
      await safeOpenBytes(file.name, bytes)
    }
  }
}
