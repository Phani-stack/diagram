import { create } from 'zustand'
import type { AppState } from '../core/types'
interface AppStoreState extends AppState {
  setAppState: (partial: Partial<AppState>) => void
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
  currentArrowHead: 'solid-triangle',
  viewBackgroundColor: '#ffffff',
  setAppState: (partial) => set((state) => ({ ...state, ...partial })),
}))
