import { create } from 'zustand'

export type DialogId = 'new-document' | 'merge' | 'split' | 'compress' | 'protect' | 'ocr' | 'convert-export' | 'convert-import' | 'print' | 'about' | null

interface DialogState {
  open: DialogId
  setOpen: (id: DialogId) => void
}

export const useDialogStore = create<DialogState>((set) => ({
  open: null,
  setOpen: (id) => set({ open: id }),
}))
