import type { ExcalidrawDataElement, Point } from './types'
import { elementBox } from '../render/renderStatic'

/**
 * Snaps a point to the nearest edge of a nearby shape (so arrows point at the
 * object, not empty space). Returns the original point when nothing is close.
 */
export function snapToObjectEdge(
  point: Point,
  elements: ExcalidrawDataElement[],
  excludeId: string | null,
  threshold: number
): Point {
  let best: Point | null = null
  let bestDist = threshold
  for (const el of elements) {
    if (el.isDeleted || el.id === excludeId) continue
    if (el.type === 'line' || el.type === 'arrow' || el.type === 'freedraw') continue
    const b = elementBox(el)
    if (b.width <= 0 && b.height <= 0) continue
    const inside =
      point.x >= b.x && point.x <= b.x + b.width && point.y >= b.y && point.y <= b.y + b.height
    let nx: number
    let ny: number
    if (inside) {
      const dl = point.x - b.x
      const dr = b.x + b.width - point.x
      const dt = point.y - b.y
      const db = b.y + b.height - point.y
      const m = Math.min(dl, dr, dt, db)
      if (m === dl) {
        nx = b.x
        ny = point.y
      } else if (m === dr) {
        nx = b.x + b.width
        ny = point.y
      } else if (m === dt) {
        nx = point.x
        ny = b.y
      } else {
        nx = point.x
        ny = b.y + b.height
      }
    } else {
      nx = Math.max(b.x, Math.min(point.x, b.x + b.width))
      ny = Math.max(b.y, Math.min(point.y, b.y + b.height))
    }
    const d = Math.hypot(point.x - nx, point.y - ny)
    if (d < bestDist) {
      bestDist = d
      best = { x: nx, y: ny }
    }
  }
  return best ?? point
}
