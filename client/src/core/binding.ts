import type { Binding, ExcalidrawDataElement, Point } from './types'
import { elementBox } from '../render/renderStatic'

const BINDABLE = new Set(['rectangle', 'diamond', 'ellipse', 'class'])

export function isBindable(el: ExcalidrawDataElement): boolean {
  return !el.isDeleted && BINDABLE.has(el.type)
}

interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** Nearest point on the shape's bounding-box boundary to `point`. */
function nearestBoundaryPoint(b: Box, point: Point): Point {
  const inside =
    point.x >= b.x && point.x <= b.x + b.width && point.y >= b.y && point.y <= b.y + b.height
  if (!inside) {
    return {
      x: Math.max(b.x, Math.min(point.x, b.x + b.width)),
      y: Math.max(b.y, Math.min(point.y, b.y + b.height)),
    }
  }
  const dl = point.x - b.x
  const dr = b.x + b.width - point.x
  const dt = point.y - b.y
  const db = b.y + b.height - point.y
  const m = Math.min(dl, dr, dt, db)
  if (m === dl) return { x: b.x, y: point.y }
  if (m === dr) return { x: b.x + b.width, y: point.y }
  if (m === dt) return { x: point.x, y: b.y }
  return { x: point.x, y: b.y + b.height }
}

/**
 * Finds a shape near `point` that an arrow endpoint can bind to. The binding
 * records the nearest boundary point so the arrow can attach anywhere on the
 * object, not just at a fixed ray intersection.
 */
export function findBinding(
  point: Point,
  elements: ExcalidrawDataElement[],
  excludeId: string | null,
  threshold: number
): Binding | null {
  let best: { el: ExcalidrawDataElement; dist: number; nearest: Point } | null = null
  for (const el of elements) {
    if (el.id === excludeId || !isBindable(el)) continue
    const b = elementBox(el)
    if (b.width <= 0 && b.height <= 0) continue
    const nearest = nearestBoundaryPoint(b, point)
    const inside =
      point.x >= b.x && point.x <= b.x + b.width && point.y >= b.y && point.y <= b.y + b.height
    const dist = inside ? 0 : Math.hypot(point.x - nearest.x, point.y - nearest.y)
    if (dist <= threshold && (!best || dist < best.dist)) best = { el, dist, nearest }
  }
  if (!best) return null
  const b = elementBox(best.el)
  const fx = b.width > 0 ? (best.nearest.x - b.x) / b.width : 0.5
  const fy = b.height > 0 ? (best.nearest.y - b.y) / b.height : 0.5
  return { elementId: best.el.id, focus: fx, gap: 0, fx, fy }
}

/** Absolute point on the shape's boundary encoded by a binding. */
export function bindingPoint(shape: ExcalidrawDataElement, binding: Binding): Point {
  const b = elementBox(shape)
  const fx = binding.fx ?? binding.focus
  const fy = binding.fy ?? 0.5
  const px = b.x + fx * b.width
  const py = b.y + fy * b.height
  if (shape.type === 'ellipse') {
    const cx = b.x + b.width / 2
    const cy = b.y + b.height / 2
    const dx = px - cx
    const dy = py - cy
    if (dx === 0 && dy === 0) return { x: cx, y: cy }
    const rx = b.width / 2 || 1
    const ry = b.height / 2 || 1
    const t = 1 / Math.sqrt((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry))
    return { x: cx + dx * t, y: cy + dy * t }
  }
  return nearestBoundaryPoint(b, { x: px, y: py })
}

type Linear = ExcalidrawDataElement & {
  points: Point[]
  startBinding: Binding | null
  endBinding: Binding | null
}

/**
 * Binds an arrow/line's endpoints to nearby shapes and snaps them to the shape
 * edges. Returns the (possibly updated) element.
 */
export function bindArrowEndpoints(
  arrow: ExcalidrawDataElement,
  elements: ExcalidrawDataElement[],
  threshold: number
): ExcalidrawDataElement {
  if (arrow.type !== 'arrow' && arrow.type !== 'line') return arrow
  const a = arrow as Linear
  const pts = a.points ?? []
  if (pts.length < 2) return arrow
  const startAbs = { x: a.x + pts[0].x, y: a.y + pts[0].y }
  const endAbs = { x: a.x + pts[pts.length - 1].x, y: a.y + pts[pts.length - 1].y }
  const startBinding = findBinding(startAbs, elements, a.id, threshold)
  const endBinding = findBinding(endAbs, elements, a.id, threshold)
  if (!startBinding && !endBinding) {
    if (a.startBinding || a.endBinding) {
      return { ...a, startBinding: null, endBinding: null } as ExcalidrawDataElement
    }
    return arrow
  }

  const byId = new Map(elements.map((el) => [el.id, el]))
  let newStart = startAbs
  let newEnd = endAbs
  if (startBinding) {
    const shape = byId.get(startBinding.elementId)
    if (shape) newStart = bindingPoint(shape, startBinding)
  }
  if (endBinding) {
    const shape = byId.get(endBinding.elementId)
    if (shape) newEnd = bindingPoint(shape, endBinding)
  }
  const newPts = pts.map((p, i) => {
    if (i === 0) return { x: 0, y: 0 }
    if (i === pts.length - 1) return { x: newEnd.x - newStart.x, y: newEnd.y - newStart.y }
    return p
  })
  return {
    ...a,
    x: newStart.x,
    y: newStart.y,
    points: newPts,
    startBinding,
    endBinding,
  } as ExcalidrawDataElement
}

/**
 * Recomputes the endpoints of every arrow/line bound to one of `changedIds`
 * so it stays attached to the shape edge. Returns a new elements array.
 */
export function updateBoundArrows(
  elements: ExcalidrawDataElement[],
  changedIds: Set<string>
): ExcalidrawDataElement[] {
  const byId = new Map(elements.map((el) => [el.id, el]))
  return elements.map((el) => {
    if (el.type !== 'arrow' && el.type !== 'line') return el
    const a = el as Linear
    const pts = a.points ?? []
    if (pts.length < 2) return el
    const startBound = !!a.startBinding && changedIds.has(a.startBinding.elementId)
    const endBound = !!a.endBinding && changedIds.has(a.endBinding.elementId)
    if (!startBound && !endBound) return el

    const startAbs = { x: a.x + pts[0].x, y: a.y + pts[0].y }
    const endAbs = { x: a.x + pts[pts.length - 1].x, y: a.y + pts[pts.length - 1].y }
    let newStart = startAbs
    let newEnd = endAbs
    if (startBound) {
      const shape = byId.get(a.startBinding!.elementId)
      if (shape) newStart = bindingPoint(shape, a.startBinding!)
    }
    if (endBound) {
      const shape = byId.get(a.endBinding!.elementId)
      if (shape) newEnd = bindingPoint(shape, a.endBinding!)
    }
    const dx = newStart.x - startAbs.x
    const dy = newStart.y - startAbs.y
    const newPts = pts.map((p, i) => {
      if (i === 0) return { x: 0, y: 0 }
      if (i === pts.length - 1) return { x: newEnd.x - newStart.x, y: newEnd.y - newStart.y }
      return { x: p.x + dx, y: p.y + dy }
    })
    return {
      ...a,
      x: newStart.x,
      y: newStart.y,
      points: newPts,
      version: a.version + 1,
      updated: Date.now(),
    } as ExcalidrawDataElement
  })
}
