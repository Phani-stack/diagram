import { useAppStore } from '../store/useAppStore'
import { useSceneStore } from '../store/useSceneStore'
import { elementBox } from '../render/renderStatic'

export interface ContentBounds {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

export function contentBounds(): ContentBounds | null {
  const els = useSceneStore.getState().elements.filter((e) => !e.isDeleted)
  if (els.length === 0) return null
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const el of els) {
    const b = elementBox(el)
    minX = Math.min(minX, b.x)
    minY = Math.min(minY, b.y)
    maxX = Math.max(maxX, b.x + b.width)
    maxY = Math.max(maxY, b.y + b.height)
  }
  return { minX, minY, maxX, maxY }
}

function viewportSize(): { w: number; h: number } {
  const canvas = document.querySelector('canvas')
  const rect = canvas?.getBoundingClientRect()
  return { w: rect?.width ?? window.innerWidth, h: rect?.height ?? window.innerHeight }
}

/** Zooms and pans so all elements fit in the viewport. */
export function fitToContent(padding = 80): void {
  const b = contentBounds()
  if (!b) return
  const { w: viewW, h: viewH } = viewportSize()
  const cw = Math.max(b.maxX - b.minX, 1)
  const ch = Math.max(b.maxY - b.minY, 1)
  const raw = Math.min((viewW - padding * 2) / cw, (viewH - padding * 2) / ch)
  const zoom = Math.max(0.1, Math.min(4, raw))
  const cx = (b.minX + b.maxX) / 2
  const cy = (b.minY + b.maxY) / 2
  useAppStore.getState().setAppState({
    zoom,
    scrollX: viewW / 2 - cx * zoom,
    scrollY: viewH / 2 - cy * zoom,
  })
}
