import type { ExcalidrawDataElement } from './types'
export interface HistoryState {
  past: ExcalidrawDataElement[][]
  future: ExcalidrawDataElement[][]
}
export function pushHistory(
  state: HistoryState,
  elements: ExcalidrawDataElement[]
): HistoryState {
  return {
    past: [...state.past, elements],
    future: [],
  }
}
export function undoHistory(
  state: HistoryState
): { elements: ExcalidrawDataElement[]; next: HistoryState } | null {
  if (state.past.length === 0) return null
  const previous = state.past[state.past.length - 1]
  const nextState = {
    past: state.past.slice(0, -1),
    future: [state.past[state.past.length - 1] ?? [], ...state.future],
  }
  return { elements: previous, next: nextState }
}
export function redoHistory(
  state: HistoryState,
  current: ExcalidrawDataElement[]
): { elements: ExcalidrawDataElement[]; next: HistoryState } | null {
  if (state.future.length === 0) return null
  const next = state.future[0]
  const nextState = {
    past: [...state.past, current],
    future: state.future.slice(1),
  }
  return { elements: next, next: nextState }
}
