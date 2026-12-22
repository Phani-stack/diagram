import type { Binding, ExcalidrawDataElement } from './types'
import { generateId } from './types'

/**
 * Clones elements with fresh ids and remaps arrow bindings so a copied arrow
 * only stays attached to shapes that were copied with it. Bindings to shapes
 * outside the copied set are cleared, so a duplicate never sticks to the
 * original object.
 */
export function cloneElements(
  els: ExcalidrawDataElement[],
  dx = 0,
  dy = 0
): ExcalidrawDataElement[] {
  const idMap = new Map<string, string>()
  const groupMap = new Map<string, string>()
  const branchMap = new Map<string, string>()
  for (const el of els) idMap.set(el.id, generateId())
  for (const el of els) {
    for (const groupId of el.groupIds) {
      if (!groupMap.has(groupId)) groupMap.set(groupId, generateId())
    }
    if (el.type === 'arrow' && el.branchGroupId && !branchMap.has(el.branchGroupId)) {
      branchMap.set(el.branchGroupId, generateId())
    }
  }

  return els.map((el) => {
    const clone = {
      ...el,
      id: idMap.get(el.id)!,
      groupIds: el.groupIds.map((groupId) => groupMap.get(groupId)!),
      ...(el.type === 'arrow' && el.branchGroupId
        ? { branchGroupId: branchMap.get(el.branchGroupId)! }
        : {}),
      x: el.x + dx,
      y: el.y + dy,
      version: el.version + 1,
      updated: Date.now(),
    } as ExcalidrawDataElement

    if (clone.type === 'arrow' || clone.type === 'line') {
      const linear = clone as ExcalidrawDataElement & {
        startBinding: Binding | null
        endBinding: Binding | null
      }
      const remap = (b: Binding | null): Binding | null => {
        if (!b) return null
        const mapped = idMap.get(b.elementId)
        return mapped ? { ...b, elementId: mapped } : null
      }
      linear.startBinding = remap(linear.startBinding)
      linear.endBinding = remap(linear.endBinding)
    }

    if (clone.boundElements) {
      clone.boundElements = clone.boundElements
        .map((b) => {
          const mapped = idMap.get(b.elementId)
          return mapped ? { ...b, elementId: mapped } : null
        })
        .filter((b): b is Binding => b !== null)
    }

    return clone
  })
}
