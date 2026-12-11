import { create } from 'zustand'
import type { ExcalidrawDataElement, AppInstanceState } from '../elements/types'
import { generateId } from '../elements/types'

interface StoreState {
  elements: ExcalidrawDataElement[]
  appState: AppInstanceState
  files: { id: string; name: string; canvasData: ExcalidrawDataElement[] }[]
  setElements: (elements: ExcalidrawDataElement[]) => void
  setAppState: (partial: Partial<AppInstanceState>) => void
  updateElement: (id: string, partial: Partial<ExcalidrawDataElement>) => void
  deleteElement: (id: string) => void
  duplicateElement: (id: string) => void
  undo: () => void
  redo: () => void
  history: { past: ExcalidrawDataElement[][]; future: ExcalidrawDataElement[][]; }
}

const initialState: StoreState = {
  elements: [],
  appState: {
    activeTool: 'select',
    selectedElementIds: [],
    scrollX: 0,
    scrollY: 0,
    zoom: 1,
    theme: 'dark',
    gridMode: false,
    currentItemStrokeColor: '#1e1e1e',
    currentItemBackgroundColor: '#fff',
    currentItemFillStyle: 'solid',
    currentItemStrokeWidth: 1,
    currentItemStrokeStyle: 'solid',
    currentItemRoughness: 1,
    collaborators: [],
  },
  files: [],
  setElements: () => {},
  setAppState: () => {},
  updateElement: () => {},
  deleteElement: () => {},
  duplicateElement: () => {},
  undo: () => {},
  redo: () => {},
  history: { past: [], future: [] },
}

export const useStore = create<StoreState>((set, get) => ({
  ...initialState,
  setElements: (elements) => set({ elements }),
  setAppState: (partial) => set((state) => ({ appState: { ...state.appState, ...partial } })),
  updateElement: (id, partial) =>
    set((state) => ({ elements: state.elements.map((el) => (el.id === id ? { ...el, ...partial } : el)) as ExcalidrawDataElement[] })),
  deleteElement: (id) =>
    set((state) => ({ elements: state.elements.filter((el) => el.id !== id) as ExcalidrawDataElement[] })),
  duplicateElement: (id) =>
    set((state) => {
      const el = state.elements.find((e) => e.id === id)
      if (!el) return state
      const copy: ExcalidrawDataElement = { ...el, id: generateId(), version: el.version + 1, versionNonce: el.versionNonce + 1 }
      return { elements: [...state.elements, copy] as ExcalidrawDataElement[] }
    }),
  undo: () => {
    const { history, elements } = get()
    if (history.past.length === 0) return
    const previous = history.past[history.past.length - 1] as ExcalidrawDataElement[]
    const newPast = history.past.slice(0, -1)
    set({ elements: previous, history: { past: newPast, future: [elements as ExcalidrawDataElement[], ...history.future] } })
  },
  redo: () => {
    const { history, elements } = get()
    if (history.future.length === 0) return
    const next = history.future[0] as ExcalidrawDataElement[]
    const newFuture = history.future.slice(1)
    set({ elements: next, history: { past: [...history.past, elements as ExcalidrawDataElement[]], future: newFuture } })
  },
}))
