import type { ExcalidrawDataElement, Point } from './types'
export function getBounds(el: ExcalidrawDataElement): { x: number; y: number; width: number; height: number } {
  const w = el.width || 0
  const h = el.height || 0
  const cx = el.x + w / 2
  const cy = el.y + h / 2
  const cos = Math.cos(el.angle)
  const sin = Math.sin(el.angle)
  const corners = [
    { x: -w / 2, y: -h / 2 },
    { x: w / 2, y: -h / 2 },
    { x: w / 2, y: h / 2 },
    { x: -w / 2, y: h / 2 },
  ]
  const pts = corners.map((c) => ({
    x: cx + c.x * cos - c.y * sin,
    y: cy + c.x * sin + c.y * cos,
  }))
  const xs = pts.map((p) => p.x)
  const ys = pts.map((p) => p.y)
  return {
    x: Math.min(...xs),
    y: Math.min(...ys),
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
  }
}
export function getCenter(el: ExcalidrawDataElement): Point {
  return { x: el.x + (el.width || 0) / 2, y: el.y + (el.height || 0) / 2 }
}
