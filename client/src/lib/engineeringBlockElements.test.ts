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
      expect(elements.some((element) => element.type === 'text' && element.text === block.name)).toBe(true)
      expect(elements.some((element) => element.type === 'line' || element.type === 'rectangle')).toBe(true)
    }
  })

  it('draws logic gates as gate outlines with leads, not generic block containers', () => {
    for (const name of ['AND gate', 'OR gate', 'NOT gate / inverter', 'XOR gate']) {
      const block = ENGINEERING_BLOCKS.find((item) => item.name === name)
      expect(block).toBeDefined()
      const elements = buildEngineeringBlock(block!, 400, 300)
      expect(elements.some((element) => element.type === 'line' && element.points.length > 3)).toBe(true)
      expect(elements.some((element) => element.type === 'rectangle' && element.width === 260)).toBe(false)
    }

    const nand = ENGINEERING_BLOCKS.find((item) => item.name === 'NAND gate')!
    expect(
      buildEngineeringBlock(nand, 400, 300).some(
        (element) => element.type === 'ellipse' && element.width === 10
      )
    ).toBe(true)
  })

  it('draws supported circuit symbols without wrapping them in block containers', () => {
    const resistor = ENGINEERING_BLOCKS.find((item) => item.name === 'Resistor')!
    const elements = buildEngineeringBlock(resistor, 400, 300)
    expect(elements.some((element) => element.type === 'line')).toBe(true)
    expect(elements.some((element) => element.type === 'rectangle' && element.width === 260)).toBe(false)
    expect(elements.some((element) => element.type === 'text' && element.text === resistor.name)).toBe(true)
  })
})
