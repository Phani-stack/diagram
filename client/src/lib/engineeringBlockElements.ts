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

  add(makeShape('rectangle', x, y, WIDTH, HEIGHT, groupId, { fill: '#ffffff', color: block.color }))
  add(makeShape('rectangle', x + 1, y + 1, WIDTH - 2, 30, groupId, { fill: block.color, color: block.color }))
  add(makeLabel(block.name, x + 10, y + 7, 13, groupId, '#1e1e1e', true))

  const circuitGlyph =
    block.category === 'Circuit diagram blocks'
      ? drawCircuitSymbol(block.name, x + 80, y + 68, groupId, STROKE)
      : null
  if (circuitGlyph) {
    circuitGlyph.forEach(add)
  } else {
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

  drawPorts(block.inputs, 'input')
  drawPorts(block.outputs, 'output')

  return elements
}
