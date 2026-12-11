import type { ExcalidrawDataElement } from './types'
export function moveElement(
  el: ExcalidrawDataElement,
  dx: number,
  dy: number
): ExcalidrawDataElement {
  return { ...el, x: el.x + dx, y: el.y + dy, updated: Date.now() }
}
export function resizeElement(
  el: ExcalidrawDataElement,
  anchor: 'top' | 'bottom' | 'left' | 'right' | 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight',
  dx: number,
  dy: number
): ExcalidrawDataElement {
  const { x, y, width: w, height: h } = el
  const width = w || 0
  const height = h || 0
  let nx = x
  let ny = y
  let nw = width
  let nh = height
  switch (anchor) {
    case 'top':
      ny = y + dy
      nh = height - dy
      break
    case 'bottom':
      nh = height + dy
      break
    case 'left':
      nx = x + dx
      nw = width - dx
      break
    case 'right':
      nw = width + dx
      break
    case 'topLeft':
      nx = x + dx
      ny = y + dy
      nw = width - dx
      nh = height - dy
      break
    case 'topRight':
      nx = x - dx
      ny = y + dy
      nw = width + dx
      nh = height - dy
      break
    case 'bottomLeft':
      nx = x + dx
      ny = y - dy
      nw = width - dx
      nh = height + dy
      break
    case 'bottomRight':
      nx = x - dx
      ny = y - dy
      nw = width + dx
      nh = height + dy
      break
  }
  return { ...el, x: nx, y: ny, width: nw, height: nh, updated: Date.now() }
}
export function rotateElement(
  el: ExcalidrawDataElement,
  cx: number,
  cy: number,
  delta: number
): ExcalidrawDataElement {
  const cos = Math.cos(delta)
  const sin = Math.sin(delta)
  const dx = el.x - cx
  const dy = el.y - cy
  const nx = cx + dx * cos - dy * sin
  const ny = cy + dx * sin + dy * cos
  return { ...el, x: nx, y: ny, angle: el.angle + delta, updated: Date.now() }
}
