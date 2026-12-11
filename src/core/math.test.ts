import { describe, it, expect } from 'vitest'
import { sceneToViewport, viewportToScene, clampZoom } from './math'
describe('math', () => {
  it('converts scene to viewport and back', () => {
    const scene = { x: 100, y: 200 }
    const zoom = 2
    const scrollX = 50
    const scrollY = 50
    const viewport = sceneToViewport(scene, zoom, scrollX, scrollY)
    expect(viewport).toEqual({ x: 100, y: 300 })
    const back = viewportToScene(viewport, zoom, scrollX, scrollY)
    expect(back).toEqual(scene)
  })
  it('clamps zoom', () => {
    expect(clampZoom(0.05)).toBe(0.1)
    expect(clampZoom(50)).toBe(30)
    expect(clampZoom(2)).toBe(2)
  })
})
