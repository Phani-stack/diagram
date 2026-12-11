import { describe, it, expect } from 'vitest'
import { hitTestElement } from './hitTest'
import type { ExcalidrawDataElement } from './types'
function makeRect(x = 0, y = 0, w = 100, h = 100): ExcalidrawDataElement {
  return {
    id: '1',
    type: 'rectangle',
    x, y, width: w, height: h, angle: 0,
    strokeColor: '#000',
    backgroundColor: '#fff',
    fillStyle: 'solid',
    strokeWidth: 1,
    strokeStyle: 'solid',
    roughness: 1,
    opacity: 100,
    seed: 1,
    version: 1,
    versionNonce: 1,
    index: '0',
    groupIds: [],
    boundElements: null,
    isDeleted: false,
    locked: false,
    roundness: null,
    updated: Date.now(),
  }
}
describe('hitTest', () => {
  it('hits inside rectangle', () => {
    const el = makeRect(0, 0, 100, 100)
    expect(hitTestElement(el, { x: 50, y: 50 })).toBe(true)
  })
  it('misses outside rectangle', () => {
    const el = makeRect(0, 0, 100, 100)
    expect(hitTestElement(el, { x: 200, y: 200 })).toBe(false)
  })
})
