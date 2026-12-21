import { createElement, createText, measureTextBox } from '../core/elements'
import type { ExcalidrawDataElement, Point } from '../core/types'
import { generateId } from '../core/types'
import type { EngineeringBlockDef } from './engineeringBlocks'

const WIDTH = 260
const HEIGHT = 172
const STROKE = '#343a40'

function makeShape(
  type: 'rectangle' | 'ellipse' | 'line',
  x: number,
  y: number,
  width: number,
  height: number,
  groupId: string,
  options: { fill?: string; color?: string; points?: Point[] } = {}
): ExcalidrawDataElement {
  const element = createElement(
    type,
    x,
    y,
    width,
    height,
    {
      backgroundColor: options.fill ?? 'transparent',
      strokeColor: options.color ?? STROKE,
      strokeWidth: 1.5,
      fillStyle: 'solid',
      roughness: 0,
    },
    options.points
  )
  return { ...element, groupIds: [groupId] }
}

function makeLabel(
  text: string,
  x: number,
  y: number,
  fontSize: number,
  groupId: string,
  color = STROKE,
  bold = false
): ExcalidrawDataElement {
  const box = measureTextBox(text, fontSize)
  const textElement = createText(x, y, text, { strokeColor: color, fontSize }) as Extract<
    ExcalidrawDataElement,
    { type: 'text' }
  >
  return {
    ...textElement,
    width: box.width,
    height: box.height,
    bold,
    groupIds: [groupId],
  }
}

function makeLine(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  groupId: string,
  color = STROKE,
  points?: Point[]
): ExcalidrawDataElement {
  return makeShape(
    'line',
    x1,
    y1,
    x2 - x1,
    y2 - y1,
    groupId,
    {
      color,
      points: points ?? [{ x: 0, y: 0 }, { x: x2 - x1, y: y2 - y1 }],
    }
  )
}

function drawCircuitSymbol(
  name: string,
  x: number,
  y: number,
  groupId: string,
  color: string
): ExcalidrawDataElement[] | null {
  const cx = x + 50
  const cy = y + 22
  const parts: ExcalidrawDataElement[] = []
  const line = (x1: number, y1: number, x2: number, y2: number, points?: Point[]) =>
    parts.push(makeLine(x1, y1, x2, y2, groupId, color, points))

  if (name.includes('Resistor')) {
    line(x, cy, x + 12, cy)
    line(x + 12, y + 4, x + 88, y + 40, [
      { x: 0, y: 18 }, { x: 10, y: 8 }, { x: 20, y: 28 }, { x: 30, y: 8 },
      { x: 40, y: 28 }, { x: 50, y: 8 }, { x: 60, y: 28 }, { x: 76, y: 18 },
    ])
    line(x + 88, cy, x + 100, cy)
  } else if (name.includes('Capacitor')) {
    line(x, cy, x + 38, cy)
    line(x + 40, y + 5, x + 40, y + 39)
    line(x + 48, y + 5, x + 48, y + 39)
    line(x + 50, cy, x + 100, cy)
    if (name.includes('Polarized')) {
      parts.push(makeLabel('+', x + 33, y - 1, 10, groupId, color, true))
    }
  } else if (name.includes('Inductor')) {
    line(x, cy, x + 12, cy)
    for (let i = 0; i < 4; i++) {
      parts.push(makeShape('ellipse', x + 12 + i * 19, y + 9, 20, 26, groupId, { color }))
    }
    line(x + 88, cy, x + 100, cy)
  } else if (name.includes('Ground')) {
    line(cx, y, cx, y + 19)
    line(x + 30, y + 19, x + 70, y + 19)
    line(x + 36, y + 26, x + 64, y + 26)
    line(x + 43, y + 33, x + 57, y + 33)
  } else if (name.includes('Voltage source') || name.includes('battery')) {
    line(x, cy, x + 36, cy)
    parts.push(makeShape('ellipse', x + 36, y + 2, 28, 40, groupId, { color }))
    line(x + 64, cy, x + 100, cy)
    parts.push(makeLabel('+', x + 45, y + 6, 10, groupId, color, true))
    parts.push(makeLabel('−', x + 45, y + 24, 10, groupId, color, true))
  } else if (name.includes('Diode') || name === 'LED') {
    line(x, cy, x + 32, cy)
    line(x + 34, y + 5, x + 34, y + 39)
    line(x + 34, y + 5, x + 63, cy)
    line(x + 63, cy, x + 34, y + 39)
    line(x + 63, y + 5, x + 63, y + 39)
    line(x + 63, cy, x + 100, cy)
    if (name === 'LED' || name.includes('Photodiode')) {
      line(x + 43, y + 4, x + 59, y - 6, [
        { x: 0, y: 0 }, { x: 16, y: -10 }, { x: 11, y: -10 },
      ])
      line(x + 58, y + 13, x + 72, y + 2, [
        { x: 0, y: 0 }, { x: 14, y: -11 }, { x: 9, y: -11 },
      ])
    }
  } else if (name.includes('Operational amplifier') || name.includes('amplifier')) {
    line(x + 23, y + 4, x + 23, y + 40, [
      { x: 0, y: 0 }, { x: 58, y: 18 }, { x: 0, y: 36 }, { x: 0, y: 0 },
    ])
    line(x, y + 13, x + 23, y + 13)
    line(x, y + 31, x + 23, y + 31)
    line(x + 81, cy, x + 100, cy)
    parts.push(makeLabel('+', x + 9, y + 3, 10, groupId, color))
    parts.push(makeLabel('−', x + 9, y + 21, 10, groupId, color))
  } else if (name.includes('transistor') || name.includes('MOSFET')) {
    parts.push(makeShape('ellipse', x + 30, y + 1, 40, 42, groupId, { color }))
    line(x + 12, cy, x + 32, cy)
    line(x + 50, y + 3, x + 50, y - 3)
    line(x + 50, y + 43, x + 50, y + 49)
    parts.push(makeLabel(name.includes('PNP') ? 'P' : 'N', x + 45, y + 8, 12, groupId, color, true))
  } else if (name.includes('Switch')) {
    line(x, cy, x + 28, cy)
    line(x + 28, cy, x + 66, y + 5)
    parts.push(makeShape('ellipse', x + 23, cy - 4, 8, 8, groupId, { fill: color, color }))
    parts.push(makeShape('ellipse', x + 63, cy - 4, 8, 8, groupId, { fill: color, color }))
    line(x + 70, cy, x + 100, cy)
  } else if (name.includes('Transformer')) {
    line(x, cy, x + 24, cy)
    line(x + 76, cy, x + 100, cy)
    for (let i = 0; i < 3; i++) {
      parts.push(makeShape('ellipse', x + 20, y + 4 + i * 11, 24, 12, groupId, { color }))
      parts.push(makeShape('ellipse', x + 56, y + 4 + i * 11, 24, 12, groupId, { color }))
    }
  } else {
    return null
  }

  return parts
}

function makePolyline(points: Point[], groupId: string, color = STROKE): ExcalidrawDataElement {
  const minX = Math.min(...points.map((point) => point.x))
  const minY = Math.min(...points.map((point) => point.y))
  const maxX = Math.max(...points.map((point) => point.x))
  const maxY = Math.max(...points.map((point) => point.y))
  return makeShape('line', minX, minY, maxX - minX, maxY - minY, groupId, {
    color,
    points: points.map((point) => ({ x: point.x - minX, y: point.y - minY })),
  })
}

function cubicPoints(start: Point, control1: Point, control2: Point, end: Point): Point[] {
  const points: Point[] = []
  for (let step = 0; step <= 12; step++) {
    const t = step / 12
    const inverse = 1 - t
    points.push({
      x:
        inverse ** 3 * start.x +
        3 * inverse ** 2 * t * control1.x +
        3 * inverse * t ** 2 * control2.x +
        t ** 3 * end.x,
      y:
        inverse ** 3 * start.y +
        3 * inverse ** 2 * t * control1.y +
        3 * inverse * t ** 2 * control2.y +
        t ** 3 * end.y,
    })
  }
  return points
}

function drawLogicGate(
  block: EngineeringBlockDef,
  x: number,
  y: number,
  groupId: string
): ExcalidrawDataElement[] {
  const parts: ExcalidrawDataElement[] = []
  const name = block.name.toLowerCase()
  const left = x + 72
  const top = y + 38
  const bottom = top + 64
  const middle = (top + bottom) / 2
  const right = left + 88
  const isTriangle = name.includes('not gate') || name.includes('buffer') || name.includes('schmitt')
  const isXor = name.includes('xor') || name.includes('xnor')
  const isOr = name.includes('or gate') || name.includes('nor') || isXor
  const isInverting =
    name.includes('nand') ||
    name.includes('nor') ||
    name.includes('xnor') ||
    name.includes('not gate') ||
    name.includes('inverter')
  const addLine = (x1: number, y1: number, x2: number, y2: number) =>
    parts.push(makeLine(x1, y1, x2, y2, groupId))

  if (isTriangle) {
    parts.push(
      makePolyline(
        [
          { x: left, y: top },
          { x: left, y: bottom },
          { x: right, y: middle },
          { x: left, y: top },
        ],
        groupId
      )
    )
  } else if (isOr) {
    const upperLeft = { x: left + 16, y: top }
    const tip = { x: right, y: middle }
    const lowerLeft = { x: left + 16, y: bottom }
    const outline = [
      ...cubicPoints(upperLeft, { x: left + 48, y: top }, { x: right - 8, y: top + 12 }, tip),
      ...cubicPoints(tip, { x: right - 8, y: bottom - 12 }, { x: left + 48, y: bottom }, lowerLeft),
      ...cubicPoints(lowerLeft, { x: left + 4, y: middle + 14 }, { x: left + 4, y: middle - 14 }, upperLeft),
    ]
    parts.push(makePolyline(outline, groupId))
    if (isXor) {
      parts.push(
        makePolyline(
          cubicPoints(
            { x: left + 4, y: top },
            { x: left - 12, y: top + 16 },
            { x: left - 12, y: bottom - 16 },
            { x: left + 4, y: bottom }
          ),
          groupId
        )
      )
    }
  } else {
    const curveCenterX = left + 48
    const outline: Point[] = [
      { x: left, y: top },
      { x: curveCenterX, y: top },
    ]
    for (let step = 0; step <= 16; step++) {
      const angle = -Math.PI / 2 + (Math.PI * step) / 16
      outline.push({
        x: curveCenterX + 32 * Math.cos(angle),
        y: middle + 32 * Math.sin(angle),
      })
    }
    outline.push({ x: left, y: bottom }, { x: left, y: top })
    parts.push(makePolyline(outline, groupId))
  }

  const inputCount = Math.max(1, Math.min(block.inputs.length, 3))
  for (let index = 0; index < inputCount; index++) {
    const py = top + ((index + 1) * (bottom - top)) / (inputCount + 1)
    const pinX = isOr ? left + 16 : left
    addLine(left - 24, py, pinX, py)
    const label = block.inputs[index] ?? 'IN'
    parts.push(makeLabel(label, left - 50, py - 6, 9, groupId, '#495057'))
  }

  if (isInverting) {
    parts.push(makeShape('ellipse', right, middle - 5, 10, 10, groupId, { color: STROKE }))
    addLine(right + 10, middle, right + 26, middle)
  } else {
    addLine(right, middle, right + 26, middle)
  }
  parts.push(makeLabel(block.outputs[0] ?? 'OUT', right + 28, middle - 6, 9, groupId, '#495057'))

  const labelWidth = measureTextBox(block.name, 12).width
  parts.push(makeLabel(block.name, x + (WIDTH - labelWidth) / 2, y + 132, 12, groupId, STROKE, true))
  return parts
}

export function buildEngineeringBlock(
  block: EngineeringBlockDef,
  centerX: number,
  centerY: number
): ExcalidrawDataElement[] {
  const x = centerX - WIDTH / 2
  const y = centerY - HEIGHT / 2
  const groupId = generateId()
  const elements: ExcalidrawDataElement[] = []
  const add = (element: ExcalidrawDataElement) => {
    elements.push({ ...element, groupIds: [groupId] })
  }

  const drawPorts = (ports: string[], side: 'input' | 'output') => {
    if (ports.length === 0) return
    const maxVisible = Math.min(ports.length, 5)
    const span = 82
    ports.slice(0, maxVisible).forEach((port, index) => {
      const py = y + 45 + ((index + 1) * span) / (maxVisible + 1)
      const isInput = side === 'input'
      const pinX = isInput ? x - 3 : x + WIDTH - 5
      add(makeShape('ellipse', pinX, py - 4, 8, 8, groupId, { fill: '#ffffff', color: block.color }))
      if (isInput) {
        add(makeLine(x - 12, py, x - 3, py, groupId, block.color))
        add(makeLabel(port, x + 9, py - 7, 9, groupId, '#495057'))
      } else {
        add(makeLine(x + WIDTH + 3, py, x + WIDTH + 12, py, groupId, block.color))
        const labelWidth = measureTextBox(port, 9).width
        add(makeLabel(port, x + WIDTH - labelWidth - 10, py - 7, 9, groupId, '#495057'))
      }
    })
    if (ports.length > maxVisible) {
      const more = `+${ports.length - maxVisible}`
      const moreY = y + HEIGHT - 18
      const moreX = side === 'input' ? x + 9 : x + WIDTH - measureTextBox(more, 9).width - 10
      add(makeLabel(more, moreX, moreY, 9, groupId, '#868e96'))
    }
  }

  if (block.category === 'Logic gates') {
    drawLogicGate(block, x, y, groupId).forEach(add)
  } else {
    const circuitGlyph =
      block.category === 'Circuit diagram blocks'
        ? drawCircuitSymbol(block.name, x + 80, y + 54, groupId, STROKE)
        : null
    if (circuitGlyph) {
      circuitGlyph.forEach(add)
      const labelWidth = measureTextBox(block.name, 12).width
      add(makeLabel(block.name, x + (WIDTH - labelWidth) / 2, y + 132, 12, groupId, STROKE, true))
    } else {
      add(makeShape('rectangle', x, y, WIDTH, HEIGHT, groupId, { fill: '#ffffff', color: block.color }))
      add(makeShape('rectangle', x + 1, y + 1, WIDTH - 2, 30, groupId, { fill: block.color, color: block.color }))
      add(makeLabel(block.name, x + 10, y + 7, 13, groupId, '#1e1e1e', true))
      add(makeShape('rectangle', x + 82, y + 70, 96, 40, groupId, { fill: '#f8f9fa', color: block.color }))
      const symbolBox = measureTextBox(block.symbol, 14)
      add(makeLabel(
        block.symbol,
        x + 130 - symbolBox.width / 2,
        y + 82,
        14,
        groupId,
        '#212529',
        true
      ))
      drawPorts(block.inputs, 'input')
      drawPorts(block.outputs, 'output')
    }
  }

  return elements
}
