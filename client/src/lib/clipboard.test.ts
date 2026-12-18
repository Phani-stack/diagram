import { describe, expect, it } from 'vitest'
import { parseClipboardText } from './clipboard'

describe('parseClipboardText', () => {
  it('imports Excalidraw elbow clipboard points and fixed segments', () => {
    const input = {
      type: 'excalidraw/clipboard',
      elements: [
        {
          id: 'arrow-id',
          type: 'arrow',
          x: 4487,
          y: -1320,
          width: 413,
          height: 840,
          angle: 0,
          points: [[0, 0], [42, 0], [42, 667], [373, 667], [373, 840], [-40, 840], [-40, 625]],
          elbowed: true,
          fixedSegments: [
            { index: 4, start: [373, 667], end: [373, 840] },
            { index: 5, start: [373, 840], end: [-40, 840] },
          ],
          startBinding: { elementId: 'shape-id', fixedPoint: [1.00875, 0.34] },
          endBinding: null,
          startArrowhead: null,
          endArrowhead: 'diamond',
        },
      ],
      files: {},
    }

    const result = parseClipboardText(JSON.stringify(input))
    expect(result).not.toBeNull()
    const arrow = result![0]
    expect(arrow.type).toBe('arrow')
    if (arrow.type !== 'arrow') return
    expect(arrow.routing).toBe('elbow')
    expect(arrow.points).toHaveLength(7)
    expect(arrow.points[5]).toEqual({ x: -40, y: 840 })
    expect(arrow.fixedSegments).toEqual([
      { index: 4, start: { x: 373, y: 667 }, end: { x: 373, y: 840 } },
      { index: 5, start: { x: 373, y: 840 }, end: { x: -40, y: 840 } },
    ])
    expect(arrow.endArrowhead).toBe('hollow-diamond')
    expect(arrow.startBinding?.fx).toBe(1.00875)
  })

  it('returns null for malformed Excalidraw clipboard data', () => {
    expect(
      parseClipboardText(
        JSON.stringify({ type: 'excalidraw/clipboard', elements: [{ id: 'bad', type: 'arrow', points: [[1]] }] })
      )
    ).toBeNull()
  })
})
