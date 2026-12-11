import type { Point } from './types'

export function sceneToViewport(
  scene: Point,
  zoom: number,
  scrollX: number,
  scrollY: number
): Point {
  return {
    x: (scene.x - scrollX) * zoom,
    y: (scene.y - scrollY) * zoom,
  }
}

export function viewportToScene(
  viewport: Point,
  zoom: number,
  scrollX: number,
  scrollY: number
): Point {
  return {
    x: viewport.x / zoom + scrollX,
    y: viewport.y / zoom + scrollY,
  }
}

export function clampZoom(z: number): number {
  return Math.max(0.1, Math.min(30, z))
}
