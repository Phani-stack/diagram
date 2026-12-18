import { describe, expect, it } from 'vitest'
import { getLinePath } from './linePath'
import type { ArrowElement } from './types'

function makeArrow(points: ArrowElement['points'], elbowed = true): ArrowElement {
  return {
    id: 'arrow',
    type: 'arrow',
    x: 0,
    y: 0,
    width: 0,
    height: 0,
    angle: 0,
    strokeColor: '#000',
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 2,
    strokeStyle: 'solid',
    roughness: 0,
    opacity: 100,
    seed: 1,
    version: 1,
    versionNonce: 1,
    index: 'a',
    groupIds: [],
    boundElements: null,
    isDeleted: false,
    locked: false,
    roundness: null,
    updated: 1,
    points,
    startBinding: null,
    endBinding: null,
    startArrowhead: null,
    endArrowhead: null,
    routing: 'elbow',
    elbowed,
  }
}

describe('getLinePath', () => {
  it('uses the supplied points for an elbow with multiple bends', () => {
    const points = [
      { x: 0, y: 0 },
      { x: 42, y: 0 },
      { x: 42, y: 667 },
      { x: 373, y: 667 },
      { x: 373, y: 840 },
    ]
    expect(getLinePath(makeArrow(points))).toEqual(points)
  })

  it('allows an elbowed arrow with no intermediate bends', () => {
    const points = [{ x: 0, y: 0 }, { x: 120, y: 80 }]
    expect(getLinePath(makeArrow(points))).toEqual(points)
  })
})
