import type { ExcalidrawDataElement, Point } from './types'
import { getBounds } from './bounds'
import { classLayout } from './elements'
import { getLinePath } from './linePath'

export function hitTestElement(
  el: ExcalidrawDataElement,
  point: Point,
  threshold = 4
): boolean {
  if (el.isDeleted || el.opacity === 0) return false
  const b = getBounds(el)
  const dx = point.x - b.x
  const dy = point.y - b.y

  if (el.type === 'class') {
    const L = classLayout(el.attributes, el.methods, el.stereotype)
    const h = Math.max(b.height, L.contentH)
    return dx >= 0 && dx <= b.width && dy >= 0 && dy <= h
  }

  if (el.type === 'text') {
    return (
      dx >= -threshold && dx <= b.width + threshold && dy >= -threshold && dy <= b.height + threshold
    )
  }

  if (el.type === 'image') {
    return dx >= 0 && dx <= b.width && dy >= 0 && dy <= b.height
  }

  if (el.type === 'rectangle' || el.type === 'diamond' || el.type === 'ellipse') {
    if (el.type === 'ellipse') {
      const rx = b.width / 2 || 1
      const ry = b.height / 2 || 1
      const px = dx - rx
      const py = dy - ry
      const d = Math.hypot(px, py)
      const theta = Math.atan2(py, px)
      const cos = Math.cos(theta)
      const sin = Math.sin(theta)
      const rEdge = 1 / Math.sqrt((cos / rx) ** 2 + (sin / ry) ** 2)
      return d <= rEdge + threshold
    }
    if (el.type === 'diamond') {
      const cx = b.width / 2
      const cy = b.height / 2
      if (Math.abs(dx - cx) / (cx || 1) + Math.abs(dy - cy) / (cy || 1) <= 1) {
        return true
      }
      const corners: Point[] = [
        { x: cx, y: 0 },
        { x: b.width, y: cy },
        { x: cx, y: b.height },
        { x: 0, y: cy },
      ]
      for (let i = 0; i < corners.length; i++) {
        if (distToSegment(point, corners[i], corners[(i + 1) % corners.length]) <= threshold) {
          return true
        }
      }
      return false
    }
    if (dx >= 0 && dx <= b.width && dy >= 0 && dy <= b.height) {
      return true
    }
    return distToRectEdge(dx, dy, b.width, b.height) <= threshold
  }

  if (el.type === 'arrow' || el.type === 'line') {
    const local = { x: point.x - el.x, y: point.y - el.y }
    return pointOnLine(local, getLinePath(el), Math.max(threshold, (el.strokeWidth || 2) / 2))
  }
  if (el.type === 'freedraw') {
    const local = { x: point.x - el.x, y: point.y - el.y }
    return pointOnPolyline(local, el.points, Math.max(threshold, 2))
  }
  return false
}

function distToRectEdge(dx: number, dy: number, w: number, h: number): number {
  const insideX = dx >= 0 && dx <= w
  const insideY = dy >= 0 && dy <= h
  if (insideX && insideY) {
    return Math.min(dx, w - dx, dy, h - dy)
  }
  const ex = Math.max(-dx, 0, dx - w)
  const ey = Math.max(-dy, 0, dy - h)
  return Math.hypot(ex, ey)
}

function pointOnLine(p: Point, pts: Point[], threshold: number): boolean {
  if (pts.length < 2) return false
  for (let i = 0; i < pts.length - 1; i++) {
    if (distToSegment(p, pts[i], pts[i + 1]) <= threshold) return true
  }
  return false
}
function pointOnPolyline(p: Point, pts: Point[], threshold: number): boolean {
  for (let i = 0; i < pts.length - 1; i++) {
    if (distToSegment(p, pts[i], pts[i + 1]) <= threshold) return true
  }
  return false
}
function distToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const lenSq = dx * dx + dy * dy
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y)
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq
  t = Math.max(0, Math.min(1, t))
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}
