import type { ExcalidrawDataElement, Point } from './types'
export function computeArrowPoints(
  el: ExcalidrawDataElement,
  bound: { elementId: string; focus: number; gap: number } | null
): Point[] {
  if (!bound) return [{ x: el.x, y: el.y + (el.height || 0) / 2 }]
  const cos = Math.cos(el.angle)
  const sin = Math.sin(el.angle)
  const w = el.width || 0
  const h = el.height || 0
  const focusX = bound.focus * w
  const focusY = bound.focus * h
  const x = el.x + focusX * cos - focusY * sin
  const y = el.y + focusX * sin + focusY * cos
  return [{ x, y }]
}
