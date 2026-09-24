import { create } from 'zustand'

interface SignatureState {
  dialogOpen: boolean
  pendingImageDataUrl: string | null
  pendingKind: 'drawn' | 'typed' | 'uploaded-image' | null
  pendingSignerName: string | null
  openDialog: () => void
  closeDialog: () => void
  setPending: (dataUrl: string, kind: 'drawn' | 'typed' | 'uploaded-image', signerName?: string) => void
  clearPending: () => void
}

export const useSignatureStore = create<SignatureState>((set) => ({
  dialogOpen: false,
  pendingImageDataUrl: null,
  pendingKind: null,
  pendingSignerName: null,
  openDialog: () => set({ dialogOpen: true }),
  closeDialog: () => set({ dialogOpen: false }),
  setPending: (dataUrl, kind, signerName) =>
    set({ pendingImageDataUrl: dataUrl, pendingKind: kind, pendingSignerName: signerName ?? null, dialogOpen: false }),
  clearPending: () => set({ pendingImageDataUrl: null, pendingKind: null, pendingSignerName: null }),
}))
