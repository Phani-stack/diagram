import type { ExcalidrawDataElement, Point } from './types'

/**
 * Returns the polyline actually drawn for a line/arrow, honoring its routing
 * (straight / elbow / curved). Points are relative to the element origin.
 * Used by both the renderer and hit-testing so they always agree.
 */
export function getLinePath(el: ExcalidrawDataElement): Point[] {
  const pts = (el as { points?: Point[] }).points ?? []
  if (pts.length < 2) return pts
  const routing = (el as { routing?: string }).routing ?? 'straight'
  if (pts.length !== 2 || routing === 'straight') return pts

  const a = pts[0]
  const b = pts[1]
  const midX = (a.x + b.x) / 2

  if (routing === 'elbow') {
    if ((el as { elbowed?: boolean }).elbowed) return pts
    const bendX = (el as { bend?: number }).bend ?? midX
    return [a, { x: bendX, y: a.y }, { x: bendX, y: b.y }, b]
  }

  if (routing === 'curved') {
    const out: Point[] = []
    const steps = 20
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const mt = 1 - t
      const x =
        mt * mt * mt * a.x + 3 * mt * mt * t * midX + 3 * mt * t * t * midX + t * t * t * b.x
      const y =
        mt * mt * mt * a.y + 3 * mt * mt * t * a.y + 3 * mt * t * t * b.y + t * t * t * b.y
      out.push({ x, y })
    }
    return out
  }

  return pts
}
