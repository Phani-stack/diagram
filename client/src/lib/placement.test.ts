import { describe, expect, it } from 'vitest'
import { createElement } from '../core/elements'
import { placeElementsWithoutOverlap } from './placement'

describe('placeElementsWithoutOverlap', () => {
  it('moves a new diagram into a nearby clear area while preserving part offsets', () => {
    const existing = createElement('rectangle', -10, -10, 20, 20)
    const first = createElement('rectangle', -20, -10, 20, 20)
    const second = createElement('ellipse', 10, 10, 20, 20)

    const [placedFirst, placedSecond] = placeElementsWithoutOverlap(
      [first, second],
      [existing],
      { x: 0, y: 0 },
      { x: -300, y: -200, width: 600, height: 400 }
    )

    expect(placedFirst.x - first.x).toBe(placedSecond.x - second.x)
    expect(placedFirst.y - first.y).toBe(placedSecond.y - second.y)
    const firstBox = {
      x: placedFirst.x,
      y: placedFirst.y,
      width: placedFirst.width,
      height: placedFirst.height,
    }
    expect(
      firstBox.x + firstBox.width + 32 <= existing.x ||
        existing.x + existing.width + 32 <= firstBox.x ||
        firstBox.y + firstBox.height + 32 <= existing.y ||
        existing.y + existing.height + 32 <= firstBox.y
    ).toBe(true)
  })
})
