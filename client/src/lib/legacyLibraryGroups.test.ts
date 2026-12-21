import { describe, expect, it } from 'vitest'
import { createRectangle, createText } from '../core/elements'
import { ungroupLegacyLibraryParts } from './legacyLibraryGroups'

describe('ungroupLegacyLibraryParts', () => {
  it('ungroups stored component parts while preserving other user groups', () => {
    const hardwareShape = createRectangle(0, 0, 20, 20)
    const hardwareLabel = createText(0, 0, 'AND gate')
    hardwareShape.groupIds = ['old-library-group']
    hardwareLabel.groupIds = ['old-library-group']

    const userShape = createRectangle(50, 0, 20, 20)
    const userLabel = createText(50, 0, 'Custom group')
    userShape.groupIds = ['user-group']
    userLabel.groupIds = ['user-group']

    const result = ungroupLegacyLibraryParts([hardwareShape, hardwareLabel, userShape, userLabel])

    expect(result[0].groupIds).toEqual([])
    expect(result[1].groupIds).toEqual([])
    expect(result[2].groupIds).toEqual(['user-group'])
    expect(result[3].groupIds).toEqual(['user-group'])
  })

  it('moves previously stacked library diagrams into separate space', () => {
    const firstShape = createRectangle(0, 0, 100, 70)
    const firstLabel = createText(20, 75, 'AND gate')
    firstShape.groupIds = ['first-library-group']
    firstLabel.groupIds = ['first-library-group']

    const secondShape = createRectangle(0, 0, 100, 70)
    const secondLabel = createText(20, 75, 'AND gate')
    secondShape.groupIds = ['second-library-group']
    secondLabel.groupIds = ['second-library-group']

    const result = ungroupLegacyLibraryParts([firstShape, firstLabel, secondShape, secondLabel])

    expect(result[2].x !== result[0].x || result[2].y !== result[0].y).toBe(true)
    expect(result[3].x - result[2].x).toBe(result[1].x - result[0].x)
    expect(result[3].y - result[2].y).toBe(result[1].y - result[0].y)
  })
})
