import { describe, expect, it } from 'vitest'
import { buildEngineeringBlock } from './engineeringBlockElements'
import { ENGINEERING_BLOCKS, ENGINEERING_CATEGORIES } from './engineeringBlocks'

describe('engineering block library', () => {
  it('covers the requested electronics and hardware categories with sub-blocks', () => {
    expect(ENGINEERING_CATEGORIES).toEqual([
      'Logic gates',
      'Flip-flops',
      'Digital circuit blocks',
      'Waveform blocks',
      'Modulation blocks',
      'Signal processing blocks',
      'Circuit diagram blocks',
      'Analog electronics blocks',
      'Microprocessor blocks',
      'Microcontroller blocks',
      'Hardware interfacing blocks',
    ])
    for (const category of ENGINEERING_CATEGORIES) {
      expect(ENGINEERING_BLOCKS.filter((block) => block.category === category).length).toBeGreaterThan(5)
    }
  })

  it('builds each library block from selectable, grouped shapes with connection pins', () => {
    for (const block of ENGINEERING_BLOCKS) {
      const elements = buildEngineeringBlock(block, 400, 300)
      const groupIds = new Set(elements.flatMap((element) => element.groupIds))
      expect(groupIds.size).toBe(1)
      expect(elements.some((element) => element.type === 'rectangle')).toBe(true)
      expect(elements.some((element) => element.type === 'ellipse')).toBe(true)
      expect(elements.some((element) => element.type === 'text' && element.text === block.name)).toBe(true)
    }
  })
})
