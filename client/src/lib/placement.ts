import type { ExcalidrawDataElement, Point } from '../core/types'
import { elementBox } from '../render/renderStatic'

export interface SceneViewport {
  x: number
  y: number
  width: number
  height: number
}

const GAP = 32

function boundsOf(elements: ExcalidrawDataElement[]) {
  const boxes = elements.map(elementBox)
  const x = Math.min(...boxes.map((box) => box.x))
  const y = Math.min(...boxes.map((box) => box.y))
  return {
    x,
    y,
    width: Math.max(...boxes.map((box) => box.x + box.width)) - x,
    height: Math.max(...boxes.map((box) => box.y + box.height)) - y,
  }
}

export function placeElementsWithoutOverlap(
  elements: ExcalidrawDataElement[],
  existing: ExcalidrawDataElement[],
  preferredCenter: Point,
  viewport: SceneViewport
): ExcalidrawDataElement[] {
  if (elements.length === 0) return elements

  const bounds = boundsOf(elements)
  const stepX = Math.max(80, bounds.width + GAP)
  const stepY = Math.max(80, bounds.height + GAP)
  const initialX = preferredCenter.x - bounds.width / 2
  const initialY = preferredCenter.y - bounds.height / 2
  const occupied = existing.filter((element) => !element.isDeleted).map(elementBox)
  let firstFree: Point | null = null

  for (let ring = 0; ring <= 32; ring++) {
    for (let row = -ring; row <= ring; row++) {
      for (let column = -ring; column <= ring; column++) {
        if (Math.max(Math.abs(row), Math.abs(column)) !== ring) continue
        const x = initialX + column * stepX
        const y = initialY + row * stepY
        const collides = occupied.some(
          (box) =>
            x < box.x + box.width + GAP &&
            x + bounds.width + GAP > box.x &&
            y < box.y + box.height + GAP &&
            y + bounds.height + GAP > box.y
        )
        if (collides) continue

        if (!firstFree) firstFree = { x, y }
        const fitsViewport =
          x >= viewport.x &&
          y >= viewport.y &&
          x + bounds.width <= viewport.x + viewport.width &&
          y + bounds.height <= viewport.y + viewport.height
        if (fitsViewport) {
          const dx = x - bounds.x
          const dy = y - bounds.y
          return elements.map((element) => ({ ...element, x: element.x + dx, y: element.y + dy }))
        }
      }
    }
  }

  if (!firstFree) return elements
  const dx = firstFree.x - bounds.x
  const dy = firstFree.y - bounds.y
  return elements.map((element) => ({ ...element, x: element.x + dx, y: element.y + dy }))
}
