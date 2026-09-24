import { create } from 'zustand'

export type ToolId =
  | 'select'
  | 'hand'
  | 'edit-text'
  | 'add-text'
  | 'highlight'
  | 'underline'
  | 'strikethrough'
  | 'draw'
  | 'note'
  | 'stamp'
  | 'sign'
  | 'redact'
  | 'shape-line'
  | 'shape-arrow'
  | 'shape-rect'
  | 'shape-circle'
  | 'image'
  | 'form-text'
  | 'form-checkbox'
  | 'form-radio'
  | 'form-dropdown'
  | 'form-signature'

export type LeftPanel = 'thumbnails' | 'bookmarks' | 'comments' | 'attachments' | null
export type RightPanel = 'properties' | 'info' | 'ai' | null
export type ZoomMode = 'custom' | 'fit-width' | 'fit-page'
export type Theme = 'light' | 'dark'

interface UiState {
  theme: Theme
  toggleTheme: () => void

  activeTool: ToolId
  setActiveTool: (tool: ToolId) => void

  leftPanel: LeftPanel
  setLeftPanel: (panel: LeftPanel) => void

  rightPanel: RightPanel
  setRightPanel: (panel: RightPanel) => void

  zoom: number
  zoomMode: ZoomMode
  /** last effective scale actually used to render pages (meaningful in fit-width/fit-page modes) */
  lastEffectiveScale: number
  setLastEffectiveScale: (scale: number) => void
  setZoom: (zoom: number) => void
  setZoomMode: (mode: ZoomMode) => void
  zoomIn: () => void
  zoomOut: () => void

  isFullscreen: boolean
  setFullscreen: (v: boolean) => void

  /** ephemeral view-only rotation (does not mutate the document), see spec §2 vs §5 */
  viewRotation: 0 | 90 | 180 | 270
  rotateViewCW: () => void
  rotateViewCCW: () => void

  searchOpen: boolean
  setSearchOpen: (v: boolean) => void
  searchQuery: string
  setSearchQuery: (v: string) => void
  searchCaseSensitive: boolean
  toggleSearchCaseSensitive: () => void
  searchWholeWord: boolean
  toggleSearchWholeWord: () => void
  searchRegex: boolean
  toggleSearchRegex: () => void

  commandPaletteOpen: boolean
  setCommandPaletteOpen: (v: boolean) => void

  currentPage: number
  setCurrentPage: (n: number) => void
  /** incremented to request the viewer scroll to `currentPage` (e.g. from thumbnail click) */
  goToPageToken: number
  goToPage: (n: number) => void
}

export const useUiStore = create<UiState>((set) => ({
  theme: (localStorage.getItem('pdf-studio-theme') as Theme) ?? 'light',
  toggleTheme: () =>
    set((s) => {
      const next = s.theme === 'light' ? 'dark' : 'light'
      localStorage.setItem('pdf-studio-theme', next)
      return { theme: next }
    }),

  activeTool: 'select',
  setActiveTool: (tool) => set({ activeTool: tool }),

  leftPanel: 'thumbnails',
  setLeftPanel: (panel) => set({ leftPanel: panel }),

  rightPanel: null,
  setRightPanel: (panel) => set({ rightPanel: panel }),

  zoom: 1,
  zoomMode: 'fit-width',
  lastEffectiveScale: 1,
  setLastEffectiveScale: (scale) => set({ lastEffectiveScale: scale }),
  setZoom: (zoom) => set({ zoom: Math.min(8, Math.max(0.1, zoom)), zoomMode: 'custom' }),
  setZoomMode: (mode) => set({ zoomMode: mode }),
  zoomIn: () => set((s) => ({ zoom: Math.min(8, s.zoom * 1.25), zoomMode: 'custom' })),
  zoomOut: () => set((s) => ({ zoom: Math.max(0.1, s.zoom / 1.25), zoomMode: 'custom' })),

  isFullscreen: false,
  setFullscreen: (v) => set({ isFullscreen: v }),

  viewRotation: 0,
  rotateViewCW: () => set((s) => ({ viewRotation: (((s.viewRotation + 90) % 360) as 0 | 90 | 180 | 270) })),
  rotateViewCCW: () => set((s) => ({ viewRotation: (((s.viewRotation + 270) % 360) as 0 | 90 | 180 | 270) })),

  searchOpen: false,
  setSearchOpen: (v) => set({ searchOpen: v }),
  searchQuery: '',
  setSearchQuery: (v) => set({ searchQuery: v }),
  searchCaseSensitive: false,
  toggleSearchCaseSensitive: () => set((s) => ({ searchCaseSensitive: !s.searchCaseSensitive })),
  searchWholeWord: false,
  toggleSearchWholeWord: () => set((s) => ({ searchWholeWord: !s.searchWholeWord })),
  searchRegex: false,
  toggleSearchRegex: () => set((s) => ({ searchRegex: !s.searchRegex })),

  commandPaletteOpen: false,
  setCommandPaletteOpen: (v) => set({ commandPaletteOpen: v }),

  currentPage: 1,
  setCurrentPage: (n) => set({ currentPage: n }),
  goToPageToken: 0,
  goToPage: (n) => set((s) => ({ currentPage: n, goToPageToken: s.goToPageToken + 1 })),
}))
