import { createClass, createText, createElement, classLayout, measureTextBox } from '../core/elements'
import type { ArrowHeadType, ExcalidrawDataElement } from '../core/types'
import type { AiResult, DiagramSpec, SketchShape } from './ai'

interface AiRelation {
  from: string
  to: string
  type?: string
  routing?: string
}

interface Point {
  x: number
  y: number
}

interface Box {
  x: number
  y: number
  w: number
  h: number
}

const normalize = (s: string): string => s.toLowerCase().replace(/\s+/g, ' ').trim()

const looseKey = (s: string): string =>
  s.toLowerCase().replace(/<<\s*\w+\s*>>/g, '').replace(/\s+/g, ' ').trim()

const singular = (s: string): string => s.replace(/(ies)$/, 'y').replace(/(es|s)$/, '')

/** Case-insensitive, plural-tolerant, prefix-tolerant name match. */
function namesMatch(a: string, b: string): boolean {
  const x = looseKey(a)
  const y = looseKey(b)
  if (x === y) return true
  const xs = singular(x)
  const ys = singular(y)
  if (xs === ys) return true
  return xs.startsWith(ys) || ys.startsWith(xs)
}

/** Point where the line from the box center toward `toward` leaves the box. */
function clipToBoxEdge(box: Box, toward: Point): Point {
  const cx = box.x + box.w / 2
  const cy = box.y + box.h / 2
  const dx = toward.x - cx
  const dy = toward.y - cy
  if (dx === 0 && dy === 0) return { x: cx, y: cy }

  let t = Infinity
  if (dx !== 0) t = Math.min(t, (dx > 0 ? box.w / 2 : -box.w / 2) / dx)
  if (dy !== 0) t = Math.min(t, (dy > 0 ? box.h / 2 : -box.h / 2) / dy)
  return { x: cx + dx * t, y: cy + dy * t }
}

interface RelationStyle {
  head: 'none' | ArrowHeadType
  dashed: boolean
  /** Diamonds belong on the owning ("whole") side, which is the `from` class. */
  headAtSource: boolean
  isInheritance: boolean
}

function styleFor(type?: string): RelationStyle {
  switch (normalize(type ?? '')) {
    case 'inheritance':
    case 'generalization':
    case 'extends':
    case 'is-a':
      return { head: 'hollow-triangle', dashed: false, headAtSource: false, isInheritance: true }
    case 'realization':
    case 'implements':
      return { head: 'hollow-triangle', dashed: true, headAtSource: false, isInheritance: true }
    case 'composition':
    case 'part-of':
      return { head: 'solid-diamond', dashed: false, headAtSource: true, isInheritance: false }
    case 'aggregation':
    case 'has-a':
      return { head: 'hollow-diamond', dashed: false, headAtSource: true, isInheritance: false }
    case 'dependency':
    case 'uses':
      return { head: 'none', dashed: true, headAtSource: false, isInheritance: false }
    default:
      return { head: 'none', dashed: false, headAtSource: false, isInheritance: false }
  }
}

const MAX_COLS = 3
const GAP_X = 80
const GAP_Y = 70
const MIN_BOX_WIDTH = 180
const BOX_PADDING_X = 24
const TITLE_FONT_SIZE = 16
const BODY_FONT_SIZE = 13
const MAX_ATTRIBUTES = 6
const MAX_METHODS = 5

/** Normalizes a UML member line: adds missing visibility signs, types and (). */
function clampMember(line: string, isMethod: boolean): string {
  let s = line.trim()
  if (!/^[+\-#]/.test(s)) s = `+ ${s}`
  if (isMethod) {
    if (!s.includes('(')) {
      s = s.includes(':') ? s.replace(/:\s*([^:]+)$/, '(): $1') : `${s}()`
    }
  } else if (!s.includes(':')) {
    s = `${s}: string`
  }
  return s
}

export function buildDiagramElements(
  spec: DiagramSpec,
  originX: number,
  originY: number
): ExcalidrawDataElement[] {
  const els: ExcalidrawDataElement[] = []
  const seen = new Set<string>()
  const classes = (spec.classes ?? []).filter((c) => {
    if (!c?.name) return false
    const key = normalize(c.name)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  if (classes.length === 0) return []

  const relations: AiRelation[] = (spec.relations ?? []).filter((r) => {
    if (!r?.from || !r?.to) return false
    if (normalize(r.from) === normalize(r.to)) return false
    return classes.some((c) => namesMatch(c.name, r.from)) && classes.some((c) => namesMatch(c.name, r.to))
  })

  // ---- inheritance depth (roots on top, subclasses below) ----
  const depth = new Map<string, number>(classes.map((c) => [normalize(c.name), 0]))
  for (let pass = 0; pass < classes.length; pass++) {
    let changed = false
    for (const rel of relations) {
      const style = styleFor(rel.type)
      if (!style.isInheritance) continue
      const child = normalize(rel.from)
      const parent = normalize(rel.to)
      const want = (depth.get(parent) ?? 0) + 1
      if ((depth.get(child) ?? 0) < want) {
        depth.set(child, want)
        changed = true
      }
    }
    if (!changed) break
  }

  // ---- clamp and measure members ----
  const items = classes.map((c, i) => {
    const attributes = (c.attributes ?? [])
      .slice(0, MAX_ATTRIBUTES)
      .map((l) => clampMember(l, false))
    const methods = (c.methods ?? []).slice(0, MAX_METHODS).map((l) => clampMember(l, true))
    const attributesStr = attributes.join('\n')
    const methodsStr = methods.join('\n')
    const { contentH } = classLayout(attributesStr, methodsStr, c.stereotype)
    const w = Math.max(
      MIN_BOX_WIDTH,
      Math.ceil(
        Math.max(
          measureTextBox(c.name, TITLE_FONT_SIZE).width,
          c.stereotype ? measureTextBox(`<<${c.stereotype}>>`, 12).width : 0,
          measureTextBox(attributesStr, BODY_FONT_SIZE).width,
          measureTextBox(methodsStr, BODY_FONT_SIZE).width
        )
      ) + BOX_PADDING_X
    )
    return { c, attributes: attributesStr, methods: methodsStr, w, h: contentH, i }
  })

  // ---- layered rows: sort by (depth, original order), chunk into rows of MAX_COLS ----
  const sorted = [...items].sort((a, b) => {
    const d = (depth.get(normalize(a.c.name)) ?? 0) - (depth.get(normalize(b.c.name)) ?? 0)
    return d !== 0 ? d : a.i - b.i
  })
  const rows: (typeof sorted)[] = []
  for (let i = 0; i < sorted.length; i += MAX_COLS) {
    rows.push(sorted.slice(i, i + MAX_COLS))
  }

  const colWidths: number[] = new Array(MAX_COLS).fill(0)
  const rowHeights: number[] = []
  for (const row of rows) {
    row.forEach((it, col) => {
      colWidths[col] = Math.max(colWidths[col], it.w)
    })
    rowHeights.push(Math.max(...row.map((it) => it.h)))
  }

  const colXs: number[] = []
  let ax = originX
  for (let col = 0; col < MAX_COLS; col++) {
    colXs.push(ax)
    ax += colWidths[col] + GAP_X
  }
  const rowYs: number[] = []
  let ay = originY
  for (const h of rowHeights) {
    rowYs.push(ay)
    ay += h + GAP_Y
  }

  // ---- place classes ----
  const boxByName = new Map<string, Box>()
  rows.forEach((row, rowIdx) => {
    row.forEach((it, col) => {
      const x = colXs[col] + (colWidths[col] - it.w) / 2
      const y = rowYs[rowIdx]
      boxByName.set(normalize(it.c.name), { x, y, w: it.w, h: it.h })
      els.push(
        createClass(
          it.c.name,
          it.attributes || '- (none)',
          it.methods || '+ (none)',
          x,
          y,
          {
            strokeColor: it.c.strokeColor,
            backgroundColor: it.c.backgroundColor,
            strokeWidth: it.c.strokeWidth,
          },
          it.c.stereotype
        )
      )
    })
  })

  // ---- relations, with parallel arrows between the same pair offset apart ----
  const pairCounts = new Map<string, number>()
  for (const rel of relations) {
    const key = [normalize(rel.from), normalize(rel.to)].sort().join('↔')
    pairCounts.set(key, (pairCounts.get(key) ?? 0) + 1)
  }
  const pairIndex = new Map<string, number>()

  for (const rel of relations) {
    const a = boxByName.get(normalize(rel.from))
    const b = boxByName.get(normalize(rel.to))
    if (!a || !b || a === b) continue

    const { head, dashed, headAtSource } = styleFor(rel.type)
    // Arrowheads are drawn at the end of the arrow, so swap direction when the
    // head should sit on the source class (composition / aggregation).
    const [src, dst] = headAtSource ? [b, a] : [a, b]

    const start = clipToBoxEdge(src, { x: dst.x + dst.w / 2, y: dst.y + dst.h / 2 })
    const end = clipToBoxEdge(dst, { x: src.x + src.w / 2, y: src.y + src.h / 2 })

    // Offset parallel arrows between the same pair so they do not overlap.
    const pairKey = [normalize(rel.from), normalize(rel.to)].sort().join('↔')
    const idx = pairIndex.get(pairKey) ?? 0
    pairIndex.set(pairKey, idx + 1)
    const total = pairCounts.get(pairKey) ?? 1
    let sx = start.x
    let sy = start.y
    let ex = end.x
    let ey = end.y
    if (total > 1) {
      const dx = ex - sx
      const dy = ey - sy
      const len = Math.hypot(dx, dy) || 1
      const off = (idx - (total - 1) / 2) * 20
      sx += (-dy / len) * off
      sy += (dx / len) * off
      ex += (-dy / len) * off
      ey += (dx / len) * off
    }

    els.push(
      createElement(
        'arrow',
        sx,
        sy,
        0,
        0,
        {
          strokeColor: '#1e1e1e',
          strokeWidth: 2,
          strokeStyle: dashed ? 'dashed' : 'solid',
          arrowHead: head,
          routing: (rel.routing as 'straight' | 'elbow' | 'curved' | undefined) ?? 'straight',
        },
        [
          { x: 0, y: 0 },
          { x: ex - sx, y: ey - sy },
        ]
      )
    )
  }

  return els
}

// ---------------------------------------------------------------- sketch mode

const SKETCH_W = 1000
const SKETCH_H = 700
const SKETCH_MARGIN = 40
const MAX_SCALE = 2

/** Scales and translates the drawing so it fills the canvas, centered. */
function autoFit(shapes: SketchShape[]): SketchShape[] {
  if (shapes.length === 0) return shapes
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const s of shapes) {
    const x0 = Math.min(s.x, s.x + s.width)
    const x1 = Math.max(s.x, s.x + s.width)
    const y0 = Math.min(s.y, s.y + s.height)
    const y1 = Math.max(s.y, s.y + s.height)
    minX = Math.min(minX, x0)
    minY = Math.min(minY, y0)
    maxX = Math.max(maxX, x1)
    maxY = Math.max(maxY, y1)
  }
  const bw = maxX - minX
  const bh = maxY - minY
  if (bw <= 0 || bh <= 0) return shapes
  const scale = Math.min(
    MAX_SCALE,
    (SKETCH_W - SKETCH_MARGIN * 2) / bw,
    (SKETCH_H - SKETCH_MARGIN * 2) / bh
  )
  const tx = (SKETCH_W - bw * scale) / 2 - minX * scale
  const ty = (SKETCH_H - bh * scale) / 2 - minY * scale
  return shapes.map((s) => ({
    ...s,
    x: s.x * scale + tx,
    y: s.y * scale + ty,
    width: s.width * scale,
    height: s.height * scale,
  }))
}

export function buildSketchElements(
  rawShapes: SketchShape[],
  originX: number,
  originY: number,
  scale = 1
): ExcalidrawDataElement[] {
  const shapes = autoFit(rawShapes)
  const els: ExcalidrawDataElement[] = []
  for (const s of shapes) {
    let x = originX + s.x * scale
    let y = originY + s.y * scale
    let w = s.width * scale
    let h = s.height * scale
    const style = {
      strokeColor: s.strokeColor ?? '#1e1e1e',
      backgroundColor: s.backgroundColor ?? 'transparent',
      strokeWidth: s.strokeWidth ?? 2,
    }
    switch (s.type) {
      case 'ellipse':
      case 'diamond':
      case 'rectangle': {
        if (w < 0) {
          x += w
          w = -w
        }
        if (h < 0) {
          y += h
          h = -h
        }
        w = Math.max(2, w)
        h = Math.max(2, h)
        els.push(createElement(s.type, x, y, w, h, style))
        break
      }
      case 'line':
        els.push(createElement('line', x, y, w, h, style))
        break
      case 'arrow':
        els.push(createElement('arrow', x, y, w, h, { ...style, arrowHead: 'none' }))
        break
      case 'text': {
        const t = createText(x, y, s.text ?? '', {
          strokeColor: style.strokeColor,
          fontSize: 16,
        })
        const created = t as ExcalidrawDataElement & { text: string }
        const box = measureTextBox(created.text, 16)
        els.push({ ...t, width: Math.max(box.width, w), height: Math.max(box.height, h) })
        break
      }
      default:
        els.push(createElement('rectangle', x, y, Math.max(2, w), Math.max(2, h), style))
        break
    }
  }
  return els
}

export function buildAiResult(
  result: AiResult,
  originX: number,
  originY: number,
  scale = 1
): ExcalidrawDataElement[] {
  if (result.kind === 'uml') {
    return buildDiagramElements(
      { classes: result.classes, relations: result.relations },
      originX,
      originY
    )
  }
  if (result.kind === 'sketch') {
    return buildSketchElements(result.shapes ?? [], originX, originY, scale)
  }
  return []
}
