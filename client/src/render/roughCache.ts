import rough from 'roughjs'
import type { ExcalidrawDataElement } from '../core/types'
import { themedFill, themedStroke, type Theme } from './theme'

const generator = rough.generator()
const cache = new Map<string, any>()

export function getDrawable(
  el: ExcalidrawDataElement,
  skipCache = false,
  theme: Theme = 'light'
): any {
  if (el.type === 'text' || el.type === 'image' || el.type === 'frame' || el.type === 'class') return null
  const key = `${el.id}:${el.version}:${theme}`
  const hit = cache.get(key)
  if (hit) return hit
  const w = el.width || 0
  const h = el.height || 0
  const isStrokeOnly = el.type === 'line' || el.type === 'arrow' || el.type === 'freedraw'
  const opts = {
    stroke: themedStroke(el.strokeColor, theme),
    strokeWidth: el.strokeWidth,
    roughness: el.roughness,
    fill:
      isStrokeOnly || !el.backgroundColor || el.backgroundColor === 'transparent'
        ? undefined
        : themedFill(el.backgroundColor, theme),
    fillStyle: el.fillStyle,
    strokeLineDash:
      el.strokeStyle === 'dashed' ? [8, 6] : el.strokeStyle === 'dotted' ? [1.5, 4] : undefined,
    seed: el.seed,
  }
  let d: any = null
  if (el.type === 'rectangle') {
    d = generator.rectangle(0, 0, w, h, opts)
  } else if (el.type === 'ellipse') {
    d = generator.ellipse(w / 2, h / 2, w, h, opts)
  } else if (el.type === 'diamond') {
    d = generator.polygon(
      [
        [w / 2, 0],
        [w, h / 2],
        [w / 2, h],
        [0, h / 2],
      ],
      opts
    )
  } else if (el.type === 'line' || el.type === 'arrow') {
    const pts = el.points && el.points.length >= 2 ? el.points : [{ x: 0, y: 0 }, { x: w, y: h }]
    d = generator.linearPath(pts.map((p) => [p.x, p.y]) as [number, number][], opts)
  } else if (el.type === 'freedraw') {
    const pts = (el.points || []).map((p) => [p.x, p.y]) as [number, number][]
    if (pts.length > 2) d = generator.curve(pts, opts)
    else if (pts.length === 2) d = generator.linearPath(pts, opts)
  }
  if (d && !skipCache) {
    cache.set(key, d)
    if (cache.size > 3000) cache.clear()
  }
  return d
}

export function clearDrawableCache() {
  cache.clear()
}
