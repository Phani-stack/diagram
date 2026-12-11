import type { AppState, ExcalidrawDataElement } from '../core/types'
import { generateId } from '../core/types'
import {
  classLayout,
  createClass,
  createElement,
  createText,
  measureTextBox,
  type CreateStyle,
} from '../core/elements'
import type { AiAction, AiElementSpec } from './ai'

export interface ActionResult {
  next: ExcalidrawDataElement[]
  appState: Partial<AppState>
  created: number
  deleted: number
  updated: number
  selected: string[]
}

export interface Viewport {
  x: number
  y: number
  width: number
  height: number
}

function boxOf(el: ExcalidrawDataElement): { x: number; y: number; width: number; height: number } {
  if (
    (el.type === 'line' || el.type === 'arrow' || el.type === 'freedraw') &&
    'points' in el &&
    el.points &&
    el.points.length > 0
  ) {
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    for (const p of el.points) {
      minX = Math.min(minX, p.x + el.x)
      minY = Math.min(minY, p.y + el.y)
      maxX = Math.max(maxX, p.x + el.x)
      maxY = Math.max(maxY, p.y + el.y)
    }
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
  }
  return { x: el.x, y: el.y, width: el.width || 0, height: el.height || 0 }
}

/** Shifts freshly created elements into the viewport when the model placed them elsewhere. */
function placeInViewport(built: ExcalidrawDataElement[], viewport?: Viewport): void {
  if (!viewport || built.length === 0) return
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const el of built) {
    const b = boxOf(el)
    minX = Math.min(minX, b.x)
    minY = Math.min(minY, b.y)
    maxX = Math.max(maxX, b.x + b.width)
    maxY = Math.max(maxY, b.y + b.height)
  }
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2
  const vx1 = viewport.x + viewport.width
  const vy1 = viewport.y + viewport.height
  const centerOutside = cx < viewport.x || cx > vx1 || cy < viewport.y || cy > vy1
  if (!centerOutside) return
  const gw = maxX - minX
  const gh = maxY - minY
  const targetX = viewport.x + (viewport.width - gw) / 2
  const targetY = viewport.y + (viewport.height - gh) / 2
  const dx = targetX - minX
  const dy = targetY - minY
  for (let i = 0; i < built.length; i++) {
    built[i] = { ...built[i], x: built[i].x + dx, y: built[i].y + dy }
  }
}

const linesOf = (value: string | undefined): string[] =>
  (value ?? '').split('\n').map((s) => s.trim())

function unionLines(current: string, additions: string[] | undefined): string {
  if (!additions || additions.length === 0) return current
  const existing = linesOf(current)
  const set = new Set(existing)
  const merged = [...existing]
  for (const line of additions) {
    const t = line.trim()
    if (t && !set.has(t)) {
      set.add(t)
      merged.push(t)
    }
  }
  return merged.join('\n')
}

function replaceLines(current: string, replacements: string[] | undefined): string {
  if (!replacements || replacements.length === 0) return current
  return replacements.map((s) => s.trim()).join('\n')
}

function removeLines(current: string, removals: string[] | undefined): string {
  if (!removals || removals.length === 0) return current
  const kill = new Set(removals.map((s) => s.trim().toLowerCase()))
  const kept = linesOf(current).filter((s) => !kill.has(s))
  return kept.join('\n')
}

function findClassIndex(elements: ExcalidrawDataElement[], name: string): number {
  const needle = name.toLowerCase().replace(/["']/g, '').trim()
  if (!needle) return -1
  for (let i = 0; i < elements.length; i++) {
    const el = elements[i]
    if (!el.isDeleted && el.type === 'class' && el.id.toLowerCase() === needle) return i
  }
  return elements.findIndex(
    (el) =>
      !el.isDeleted &&
      el.type === 'class' &&
      typeof el.title === 'string' &&
      (el.title.toLowerCase() === needle || el.title.toLowerCase().includes(needle))
  )
}

function findTextIndex(elements: ExcalidrawDataElement[], name: string): number {
  const needle = name.toLowerCase().replace(/["']/g, '').trim()
  if (!needle) return -1
  for (let i = 0; i < elements.length; i++) {
    const el = elements[i]
    if (!el.isDeleted && el.type === 'text' && el.id.toLowerCase() === needle) return i
  }
  return elements.findIndex(
    (el) =>
      !el.isDeleted &&
      el.type === 'text' &&
      typeof el.text === 'string' &&
      (el.text.toLowerCase() === needle || el.text.toLowerCase().includes(needle))
  )
}

/** Indices of elements an action targets (id > ids > scope > elementType > name > selection). */
function matchIndices(
  elements: ExcalidrawDataElement[],
  action: AiAction,
  selectedIds: Record<string, true>
): number[] {
  const scope = (action.scope ?? '').toLowerCase().trim()
  const name = (action.name ?? '').toLowerCase().replace(/["']/g, '').trim()
  const type = (action.elementType ?? '').toLowerCase().trim()
  const id = action.id?.toLowerCase().trim()
  const ids = action.ids?.map((s) => s.toLowerCase().trim())
  const hasTarget = !!(id || (ids && ids.length) || scope || type || name)

  const out: number[] = []
  for (let i = 0; i < elements.length; i++) {
    const el = elements[i]
    if (el.isDeleted) continue
    let match = false
    if (id && el.id.toLowerCase() === id) match = true
    else if (ids && ids.includes(el.id.toLowerCase())) match = true
    else if (scope === 'all' || scope === 'everything' || scope === 'page') match = true
    else if (type && el.type === type) match = true
    else if (name) {
      const title = 'title' in el && typeof el.title === 'string' ? el.title.toLowerCase() : ''
      const text = 'text' in el && typeof el.text === 'string' ? el.text.toLowerCase() : ''
      if (
        (title && (title === name || title.includes(name))) ||
        (text && (text === name || text.includes(name)))
      ) {
        match = true
      }
    }
    if (match) out.push(i)
  }

  if (out.length === 0 && !hasTarget) {
    for (let i = 0; i < elements.length; i++) {
      if (!elements[i].isDeleted && selectedIds[elements[i].id]) out.push(i)
    }
  }
  return out
}

function stylePatch(action: AiAction): Record<string, unknown> {
  const patch: Record<string, unknown> = {}
  if (action.strokeColor) patch.strokeColor = action.strokeColor
  if (action.backgroundColor) patch.backgroundColor = action.backgroundColor
  if (action.fillStyle) patch.fillStyle = action.fillStyle
  if (action.strokeWidth !== undefined) patch.strokeWidth = action.strokeWidth
  if (action.strokeStyle) patch.strokeStyle = action.strokeStyle
  if (action.roughness !== undefined) patch.roughness = action.roughness
  if (action.opacity !== undefined) patch.opacity = action.opacity
  if (action.fontSize !== undefined) patch.fontSize = action.fontSize
  if (action.textAlign) patch.textAlign = action.textAlign
  if (action.arrowHead) patch.arrowHead = action.arrowHead
  if (action.routing) patch.routing = action.routing
  return patch
}

function buildElement(
  spec: AiElementSpec,
  originX: number,
  originY: number
): ExcalidrawDataElement | null {
  const type = spec.type.toLowerCase().trim()
  const x = spec.x ?? originX
  const y = spec.y ?? originY
  const style: CreateStyle = {
    strokeColor: spec.strokeColor,
    backgroundColor: spec.backgroundColor,
    strokeStyle: spec.strokeStyle as CreateStyle['strokeStyle'],
    strokeWidth: spec.strokeWidth,
    fillStyle: spec.fillStyle as CreateStyle['fillStyle'],
    roughness: spec.roughness as CreateStyle['roughness'],
    arrowHead: spec.arrowHead as CreateStyle['arrowHead'],
    routing: spec.routing as CreateStyle['routing'],
  }

  if (type === 'text') {
    const content = spec.text ?? ''
    const fontSize = spec.fontSize ?? 20
    const t = createText(x, y, content, { strokeColor: spec.strokeColor, fontSize })
    const box = measureTextBox(content, fontSize)
    return {
      ...t,
      width: box.width,
      height: box.height,
      textAlign: (spec.textAlign as 'left' | 'center' | 'right') ?? 'left',
    } as ExcalidrawDataElement
  }
  if (type === 'class') {
    const attrs = (spec.attributes ?? []).join('\n') || '- (none)'
    const meths = (spec.methods ?? []).join('\n') || '+ (none)'
    return createClass(spec.title ?? 'Class', attrs, meths, x, y, style, spec.stereotype)
  }
  if (type === 'line' || type === 'arrow') {
    const points =
      spec.points && spec.points.length >= 2
        ? spec.points
        : [
            { x: 0, y: 0 },
            { x: spec.width ?? 160, y: spec.height ?? 0 },
          ]
    return createElement(type, x, y, spec.width ?? 0, spec.height ?? 0, style, points)
  }
  if (type === 'rectangle' || type === 'diamond' || type === 'ellipse') {
    return createElement(type, x, y, spec.width ?? 160, spec.height ?? 100, style)
  }
  if (type === 'freedraw') {
    return createElement('freedraw', x, y, spec.width ?? 0, spec.height ?? 0, style, spec.points ?? [])
  }
  return null
}

/**
 * Applies AI-issued actions to the scene. Supports full canvas control:
 * create, delete, update/add/remove (class compartments + text), style, move,
 * resize, rotate, duplicate, layer ordering, lock/unlock, text edits, canvas
 * settings, selection and grouping. All element changes are soft (isDeleted /
 * version bumps) so everything stays undoable.
 */
export function executeAiActions(
  actions: AiAction[],
  elements: ExcalidrawDataElement[],
  selectedIds: Record<string, true> = {},
  originX = 0,
  originY = 0,
  viewport?: Viewport
): ActionResult {
  let next = [...elements]
  let created = 0
  let deleted = 0
  let updated = 0
  const appState: Partial<AppState> = {}
  const selected: string[] = []
  const doomed = new Set<string>()

  for (const action of actions) {
    const scope = (action.scope ?? '').toLowerCase()

    if (action.type === 'create') {
      const specs = action.elements ?? (action.element ? [action.element] : [])
      const built: ExcalidrawDataElement[] = []
      let offset = 0
      for (const spec of specs) {
        const el = buildElement(spec, originX + offset, originY + offset)
        if (!el) continue
        built.push(el)
        offset += 20
      }
      placeInViewport(built, viewport)
      for (const el of built) next.push(el)
      created += built.length
      continue
    }

    if (action.type === 'canvas') {
      const c = action.canvas ?? {}
      if (c.viewBackgroundColor) appState.viewBackgroundColor = c.viewBackgroundColor
      if (typeof c.gridEnabled === 'boolean') appState.gridEnabled = c.gridEnabled
      if (c.zoom !== undefined) appState.zoom = Math.min(4, Math.max(0.1, c.zoom))
      if (c.scrollX !== undefined) appState.scrollX = c.scrollX
      if (c.scrollY !== undefined) appState.scrollY = c.scrollY
      continue
    }

    if (action.type === 'select') {
      const idx = matchIndices(next, action, selectedIds)
      for (const i of idx) selected.push(next[i].id)
      continue
    }

    if (action.type === 'delete') {
      if (scope === 'all' || scope === 'everything' || scope === 'page') {
        for (const el of next) if (!el.isDeleted) doomed.add(el.id)
        continue
      }
      const idx = matchIndices(next, action, selectedIds)
      for (const i of idx) doomed.add(next[i].id)
      continue
    }

    if (action.type === 'style') {
      const patch = stylePatch(action)
      if (Object.keys(patch).length === 0) continue
      const idx = matchIndices(next, action, selectedIds)
      for (const i of idx) {
        const el = next[i]
        const extra: Record<string, unknown> = {}
        if (patch.fontSize !== undefined && el.type === 'text') {
          const box = measureTextBox(el.text, patch.fontSize as number)
          extra.width = box.width
          extra.height = box.height
        }
        next[i] = {
          ...el,
          ...patch,
          ...extra,
          version: el.version + 1,
          updated: Date.now(),
        } as ExcalidrawDataElement
        updated++
      }
      continue
    }

    if (action.type === 'move') {
      const idx = matchIndices(next, action, selectedIds)
      for (const i of idx) {
        const el = next[i]
        const nx = action.x !== undefined ? action.x : el.x + (action.dx ?? 0)
        const ny = action.y !== undefined ? action.y : el.y + (action.dy ?? 0)
        next[i] = { ...el, x: nx, y: ny, version: el.version + 1, updated: Date.now() }
        updated++
      }
      continue
    }

    if (action.type === 'resize') {
      const idx = matchIndices(next, action, selectedIds)
      for (const i of idx) {
        const el = next[i]
        const w =
          action.width ?? (action.dw !== undefined ? (el.width || 0) + action.dw : undefined)
        const h =
          action.height ?? (action.dh !== undefined ? (el.height || 0) + action.dh : undefined)
        if (w === undefined && h === undefined) continue
        if (el.type === 'line' || el.type === 'arrow' || el.type === 'freedraw') {
          const pts = el.points ?? []
          let minX = Infinity
          let minY = Infinity
          let maxX = -Infinity
          let maxY = -Infinity
          for (const p of pts) {
            minX = Math.min(minX, p.x)
            minY = Math.min(minY, p.y)
            maxX = Math.max(maxX, p.x)
            maxY = Math.max(maxY, p.y)
          }
          const cw = maxX - minX || 1
          const ch = maxY - minY || 1
          const sx = w !== undefined ? w / cw : 1
          const sy = h !== undefined ? h / ch : 1
          next[i] = {
            ...el,
            points: pts.map((p) => ({ x: p.x * sx, y: p.y * sy })),
            width: w ?? el.width,
            height: h ?? el.height,
            version: el.version + 1,
            updated: Date.now(),
          } as ExcalidrawDataElement
        } else {
          next[i] = {
            ...el,
            width: Math.max(2, w ?? el.width),
            height: Math.max(2, h ?? el.height),
            version: el.version + 1,
            updated: Date.now(),
          }
        }
        updated++
      }
      continue
    }

    if (action.type === 'rotate') {
      if (action.angle === undefined) continue
      const idx = matchIndices(next, action, selectedIds)
      const rad = (action.angle * Math.PI) / 180
      for (const i of idx) {
        const el = next[i]
        next[i] = { ...el, angle: rad, version: el.version + 1, updated: Date.now() }
        updated++
      }
      continue
    }

    if (action.type === 'duplicate') {
      const idx = matchIndices(next, action, selectedIds)
      for (const i of idx) {
        const el = next[i]
        const clone = {
          ...el,
          id: generateId(),
          x: el.x + 20,
          y: el.y + 20,
          version: el.version + 1,
          updated: Date.now(),
        } as ExcalidrawDataElement
        next.push(clone)
        created++
      }
      continue
    }

    if (action.type === 'layer') {
      const idx = matchIndices(next, action, selectedIds)
      if (idx.length === 0) continue
      const ids = new Set(idx.map((i) => next[i].id))
      const pos = (action.position ?? 'front').toLowerCase()
      if (pos === 'front' || pos === 'top') {
        const moved = next.filter((el) => ids.has(el.id))
        const rest = next.filter((el) => !ids.has(el.id))
        next = [...rest, ...moved]
      } else if (pos === 'back' || pos === 'bottom') {
        const moved = next.filter((el) => ids.has(el.id))
        const rest = next.filter((el) => !ids.has(el.id))
        next = [...moved, ...rest]
      } else if (pos === 'forward' || pos === 'up') {
        for (let i = next.length - 2; i >= 0; i--) {
          if (ids.has(next[i].id) && !ids.has(next[i + 1].id)) {
            const tmp = next[i]
            next[i] = next[i + 1]
            next[i + 1] = tmp
          }
        }
      } else if (pos === 'backward' || pos === 'down') {
        for (let i = 1; i < next.length; i++) {
          if (ids.has(next[i].id) && !ids.has(next[i - 1].id)) {
            const tmp = next[i]
            next[i] = next[i - 1]
            next[i - 1] = tmp
          }
        }
      }
      updated += idx.length
      continue
    }

    if (action.type === 'lock' || action.type === 'unlock') {
      const idx = matchIndices(next, action, selectedIds)
      const locked = action.type === 'lock'
      for (const i of idx) {
        const el = next[i]
        next[i] = { ...el, locked, version: el.version + 1, updated: Date.now() }
        updated++
      }
      continue
    }

    if (action.type === 'group' || action.type === 'ungroup') {
      const idx = matchIndices(next, action, selectedIds)
      if (action.type === 'group') {
        const gid = generateId()
        for (const i of idx) {
          const el = next[i]
          next[i] = {
            ...el,
            groupIds: [...(el.groupIds ?? []), gid],
            version: el.version + 1,
            updated: Date.now(),
          }
          updated++
        }
      } else {
        for (const i of idx) {
          const el = next[i]
          next[i] = { ...el, groupIds: [], version: el.version + 1, updated: Date.now() }
          updated++
        }
      }
      continue
    }

    if (action.type === 'text') {
      const idx = matchIndices(next, action, selectedIds)
      for (const i of idx) {
        const el = next[i]
        if (el.type !== 'text' || action.text === undefined) continue
        const box = measureTextBox(action.text, el.fontSize ?? 20)
        next[i] = {
          ...el,
          text: action.text,
          width: box.width,
          height: box.height,
          version: el.version + 1,
          updated: Date.now(),
        } as ExcalidrawDataElement
        updated++
      }
      continue
    }

    if (action.type === 'update' || action.type === 'add' || action.type === 'remove') {
      const classIdx = findClassIndex(next, action.name ?? action.id ?? '')
      if (classIdx !== -1) {
        const el = next[classIdx] as ExcalidrawDataElement & {
          title: string
          attributes: string
          methods: string
          stereotype?: string
        }
        let attrs = el.attributes
        let meths = el.methods
        if (action.type === 'add') {
          attrs = unionLines(attrs, action.attributes)
          meths = unionLines(meths, action.methods)
        } else if (action.type === 'remove') {
          attrs = removeLines(attrs, action.attributes)
          meths = removeLines(meths, action.methods)
        } else {
          if (action.attributes) attrs = replaceLines(attrs, action.attributes)
          if (action.methods) meths = replaceLines(meths, action.methods)
        }
        const title = action.type === 'update' && action.title ? action.title : el.title
        const stereotype =
          action.stereotype !== undefined ? action.stereotype || undefined : el.stereotype
        const L = classLayout(attrs, meths, stereotype)
        next[classIdx] = {
          ...el,
          title,
          attributes: attrs,
          methods: meths,
          stereotype: stereotype || undefined,
          height: Math.max(el.height || 0, L.contentH),
          version: el.version + 1,
          updated: Date.now(),
        } as ExcalidrawDataElement
        updated++
        continue
      }

      const textIdx = findTextIndex(next, action.name ?? action.id ?? '')
      if (textIdx !== -1) {
        const el = next[textIdx] as ExcalidrawDataElement & { text: string }
        if (action.type === 'update' && action.text !== undefined) {
          const box = measureTextBox(action.text, (el as { fontSize?: number }).fontSize ?? 20)
          next[textIdx] = {
            ...el,
            text: action.text,
            width: box.width,
            height: box.height,
            version: el.version + 1,
            updated: Date.now(),
          } as ExcalidrawDataElement
          updated++
        } else if (action.type === 'add' && action.text) {
          const merged = `${el.text}\n${action.text}`
          const box = measureTextBox(merged, (el as { fontSize?: number }).fontSize ?? 20)
          next[textIdx] = {
            ...el,
            text: merged,
            width: box.width,
            height: box.height,
            version: el.version + 1,
            updated: Date.now(),
          } as ExcalidrawDataElement
          updated++
        } else if (action.type === 'remove') {
          doomed.add(el.id)
        }
        continue
      }
      continue
    }
  }

  if (doomed.size > 0) {
    next = next.map((el) => {
      if (doomed.has(el.id) && !el.isDeleted) {
        deleted++
        return { ...el, isDeleted: true, version: el.version + 1, updated: Date.now() }
      }
      return el
    })
  }

  if (selected.length > 0) {
    const selMap: Record<string, true> = {}
    for (const id of selected) selMap[id] = true
    appState.selectedElementIds = selMap
  }

  return { next, appState, created, deleted, updated, selected }
}
