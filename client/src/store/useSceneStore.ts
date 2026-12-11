import { create } from 'zustand'
interface SceneStoreState {
  elements: any[]
  setElements: (elements: any[]) => void
  deleteElement: (id: string) => void
  duplicateElement: (id: string) => void
  updateElement: (id: string, partial: any) => void
  history: { past: any[][]; future: any[][] }
  pushHistory: () => void
  undo: () => void
  redo: () => void
}
export const useSceneStore = create<SceneStoreState>((set, get) => ({
  elements: [],
  setElements: (elements: any[]) => set({ elements }),
  deleteElement: (id: string) =>
    set((state: SceneStoreState) => ({
      elements: state.elements.filter((el: any) => el.id !== id),
    })),
  duplicateElement: (id: string) =>
    set((state: SceneStoreState) => {
      const el = state.elements.find((e: any) => e.id === id)
      if (!el) return state
      const copy: any = {
        ...el,
        id: crypto.randomUUID(),
        version: el.version + 1,
        versionNonce: el.versionNonce + 1,
        updated: Date.now(),
      }
      return { elements: [...state.elements, copy] }
    }),
  updateElement: (id, partial) =>
    set((state: SceneStoreState) => ({
      elements: state.elements.map((el: any) =>
        el.id === id ? { ...el, ...partial, updated: Date.now() } : el
      ),
    })),
  history: { past: [], future: [] },
  pushHistory: () =>
    set((state: SceneStoreState) => ({
      history: {
        past: [...state.history.past, state.elements].slice(-100),
        future: [],
      },
    })),
  undo: () => {
    const { history, elements } = get()
    if (history.past.length === 0) return
    const previous = history.past[history.past.length - 1]
    const nextPast = history.past.slice(0, -1)
    set({ elements: previous, history: { past: nextPast, future: [elements, ...history.future] } })
  },
  redo: () => {
    const { history, elements } = get()
    if (history.future.length === 0) return
    const next = history.future[0]
    const nextFuture = history.future.slice(1)
    set({ elements: next, history: { past: [...history.past, elements], future: nextFuture } })
  },
}))
