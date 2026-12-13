import { create } from 'zustand'
import type { AppState } from '../core/types'
interface AppStoreState extends AppState {
  setAppState: (partial: Partial<AppState>) => void
  viewOnly: boolean
  shareToken: string | null
  setViewOnly: (viewOnly: boolean, shareToken?: string | null) => void
}
export const useAppStore = create<AppStoreState>((set) => ({
  activeTool: 'select',
  toolLocked: false,
  previousTool: 'select',
  selectedElementIds: {},
  scrollX: 0,
  scrollY: 0,
  zoom: 1,
  theme: 'light',
  gridEnabled: true,
  editingTextId: null,
  draggingElement: null,
  currentItemStyle: {},
  currentArrowHead: 'arrow',
  viewBackgroundColor: '#ffffff',
  viewOnly: false,
  shareToken: null,
  setAppState: (partial) => set((state) => ({ ...state, ...partial })),
  setViewOnly: (viewOnly, shareToken = null) =>
    set((state) => ({ ...state, viewOnly, shareToken })),
}))
