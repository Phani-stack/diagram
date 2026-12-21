import type { ExcalidrawDataElement } from '../core/types'
import { elementBox } from '../render/renderStatic'
import { COMPONENTS } from './components'
import { ENGINEERING_BLOCKS } from './engineeringBlocks'
import { placeElementsWithoutOverlap } from './placement'

const libraryNames = new Set([
  ...COMPONENTS.map((component) => component.name),
  ...ENGINEERING_BLOCKS.map((block) => block.name),
])

export function ungroupLegacyLibraryParts(
  elements: ExcalidrawDataElement[]
): ExcalidrawDataElement[] {
  const legacyGroupIds = new Set(
    elements
      .filter((element) => element.type === 'text' && libraryNames.has(element.text))
      .flatMap((element) => element.groupIds)
  )
  if (legacyGroupIds.size === 0) return elements

  let migrated = [...elements]
  for (const groupId of legacyGroupIds) {
    const members = migrated.filter((element) => element.groupIds.includes(groupId))
    if (members.length === 0) continue
    const memberIds = new Set(members.map((element) => element.id))
    const others = migrated.filter((element) => !memberIds.has(element.id))
    const boxes = members.map(elementBox)
    const x = Math.min(...boxes.map((box) => box.x))
    const y = Math.min(...boxes.map((box) => box.y))
    const right = Math.max(...boxes.map((box) => box.x + box.width))
    const bottom = Math.max(...boxes.map((box) => box.y + box.height))
    const center = { x: (x + right) / 2, y: (y + bottom) / 2 }
    const ungrouped = members.map((element) => ({ ...element, groupIds: [] }))
    const placed = placeElementsWithoutOverlap(ungrouped, others, center, {
      x: center.x - 50000,
      y: center.y - 50000,
      width: 100000,
      height: 100000,
    })
    const placedById = new Map(placed.map((element) => [element.id, element]))
    migrated = migrated.map((element) => {
      const replacement = placedById.get(element.id)
      if (!replacement) return element
      const moved = replacement.x !== element.x || replacement.y !== element.y
      return moved
        ? { ...replacement, version: element.version + 1, updated: Date.now() }
        : replacement
    })
  }
  return migrated
}
