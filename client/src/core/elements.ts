import type { ArrowHeadType, ArrowRouting, ExcalidrawDataElement, Point } from './types'
import { generateId, generateSeed } from './types'

export interface CreateStyle {
  strokeColor?: string
  backgroundColor?: string
  strokeStyle?: 'solid' | 'dashed' | 'dotted'
  strokeWidth?: number
  fillStyle?: 'hachure' | 'cross-hatch' | 'solid'
  roughness?: 0 | 1 | 2
  arrowHead?: 'none' | ArrowHeadType
  startArrowHead?: 'none' | ArrowHeadType
  routing?: ArrowRouting
}

export function createRectangle(x: number, y: number, w: number, h: number): ExcalidrawDataElement {
  return {
    id: generateId(),
    type: 'rectangle',
    x, y, width: w, height: h, angle: 0,
    strokeColor: '#1e1e1e',
    backgroundColor: '#ffffff',
    fillStyle: 'solid',
    strokeWidth: 1,
    strokeStyle: 'solid',
    roughness: 1,
    opacity: 100,
    seed: generateSeed(),
    version: 1,
    versionNonce: 1,
    index: '0',
    groupIds: [],
    boundElements: null,
    isDeleted: false,
    locked: false,
    roundness: null,
    updated: Date.now(),
  }
}

const measureCtx =
  typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null

export const TEXT_FONT = '"JetBrains Mono", Arial, sans-serif'

export const FONT_FAMILIES: { label: string; value: string }[] = [
  { label: 'JetBrains Mono', value: '"JetBrains Mono", Arial, sans-serif' },
  { label: 'Arial', value: 'Arial, Helvetica, sans-serif' },
  { label: 'Helvetica', value: 'Helvetica, Arial, sans-serif' },
  { label: 'Verdana', value: 'Verdana, Geneva, sans-serif' },
  { label: 'Trebuchet MS', value: '"Trebuchet MS", Helvetica, sans-serif' },
  { label: 'Georgia', value: 'Georgia, "Times New Roman", serif' },
  { label: 'Times New Roman', value: '"Times New Roman", Times, serif' },
  { label: 'Courier New', value: '"Courier New", Courier, monospace' },
  { label: 'Comic Sans MS', value: '"Comic Sans MS", "Comic Sans", cursive' },
  { label: 'Impact', value: 'Impact, Charcoal, sans-serif' },
]

/** Resolves a stored fontFamily value to a usable CSS font stack. */
export function fontStack(family?: string): string {
  if (!family) return TEXT_FONT
  const match = FONT_FAMILIES.find((f) => f.label === family || f.value === family)
  return match ? match.value : family
}

export function measureTextBox(
  text: string,
  fontSize: number,
  fontFamily?: string
): { width: number; height: number } {
  const lineH = fontSize * 1.25
  if (typeof document !== 'undefined' && document.fonts) {
    if (!document.fonts.check(`${fontSize}px Caveat`)) {
      document.fonts.load(`${fontSize}px Caveat`)
    }
  }
  if (!measureCtx) return { width: fontSize * 2, height: lineH }
  measureCtx.font = `${fontSize}px ${fontStack(fontFamily)}`
  const lines = text.split('\n')
  let w = 0
  for (const line of lines) w = Math.max(w, measureCtx.measureText(line || ' ').width)
  return { width: Math.max(16, w + 2), height: Math.max(lineH, lines.length * lineH) }
}

export function createText(
  x: number,
  y: number,
  text: string,
  style?: {
    strokeColor?: string
    fontSize?: number
    width?: number
    textAlign?: 'left' | 'center' | 'right'
  }
): ExcalidrawDataElement {
  return {
    id: generateId(),
    type: 'text',
    x, y, width: style?.width ?? 0, height: 0, angle: 0,
    strokeColor: style?.strokeColor ?? '#1e1e1e',
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 1,
    strokeStyle: 'solid',
    roughness: 1,
    opacity: 100,
    seed: generateSeed(),
    version: 1,
    versionNonce: 1,
    index: '0',
    groupIds: [],
    boundElements: null,
    isDeleted: false,
    locked: false,
    roundness: null,
    updated: Date.now(),
    text,
    fontSize: style?.fontSize ?? 20,
    fontFamily: 'Comic Sans MS',
    textAlign: style?.textAlign ?? 'left',
    verticalAlign: 'top',
    containerId: null,
    bold: false,
    italic: false,
    underline: false,
    strike: false,
  }
}

function baseElement(x: number, y: number, w: number, h: number, style?: CreateStyle) {
  return {
    id: generateId(),
    x, y, width: w, height: h, angle: 0,
    strokeColor: style?.strokeColor ?? '#1e1e1e',
    backgroundColor: style?.backgroundColor ?? 'transparent',
    fillStyle: style?.fillStyle ?? ('solid' as const),
    strokeWidth: style?.strokeWidth ?? 2,
    strokeStyle: (style?.strokeStyle ?? 'solid') as 'solid' | 'dashed' | 'dotted',
    roughness: (style?.roughness ?? 1) as 0 | 1 | 2,
    opacity: 100,
    seed: generateSeed(),
    version: 1,
    versionNonce: 1,
    index: '0',
    groupIds: [] as string[],
    boundElements: null,
    isDeleted: false,
    locked: false,
    roundness: null,
    updated: Date.now(),
  }
}

export function createElement(
  type: string,
  x: number,
  y: number,
  w: number,
  h: number,
  style?: CreateStyle,
  points?: Point[]
): ExcalidrawDataElement {
  const base = baseElement(x, y, w, h, style)
  if (type === 'rectangle' || type === 'diamond' || type === 'ellipse') {
    return { ...base, type } as ExcalidrawDataElement
  }
  if (type === 'line' || type === 'arrow') {
    const endHead =
      type === 'arrow' && style?.arrowHead && style.arrowHead !== 'none' ? style.arrowHead : null
    const startHead =
      type === 'arrow' && style?.startArrowHead && style.startArrowHead !== 'none'
        ? style.startArrowHead
        : null
    return {
      ...base,
      type,
      points: points ?? [{ x: 0, y: 0 }, { x: w, y: h }],
      startBinding: null,
      endBinding: null,
      startArrowhead: startHead,
      endArrowhead: endHead,
      routing: style?.routing ?? 'straight',
      ...(endHead ? { arrowHead: endHead } : {}),
    } as ExcalidrawDataElement
  }
  if (type === 'freedraw') {
    return { ...base, type, points: points ?? [], pressures: [] } as ExcalidrawDataElement
  }
  if (type === 'class') {
    const layout = classLayout('+ attribute: type', '+ method()')
    return {
      ...base,
      type,
      backgroundColor: '#ffffff',
      title: 'ClassName',
      attributes: '+ attribute: type',
      methods: '+ method()',
      width: Math.max(180, w),
      height: layout.contentH,
    } as ExcalidrawDataElement
  }
  throw new Error(`createElement: unsupported type "${type}"`)
}

export function classLayout(attributes: string, methods: string, stereotype?: string) {
  const lineH = 20
  const pad = 8
  const titleH = stereotype ? 48 : 32
  const attrsH = Math.max(1, attributes.split('\n').length) * lineH + pad
  const methH =
    stereotype === 'enum' ? 0 : Math.max(1, methods.split('\n').length) * lineH + pad
  return { lineH, pad, titleH, attrsH, methH, contentH: titleH + attrsH + methH }
}

export function createImage(
  x: number,
  y: number,
  w: number,
  h: number,
  dataUrl: string
): ExcalidrawDataElement {
  return {
    ...baseElement(x, y, w, h, { backgroundColor: 'transparent' }),
    type: 'image',
    fileId: generateId(),
    scale: 1,
    rotation: 0,
    dataUrl,
  } as ExcalidrawDataElement
}

export function createClass(
  title: string,
  attributes: string,
  methods: string,
  x: number,
  y: number,
  style?: CreateStyle,
  stereotype?: string
): ExcalidrawDataElement {
  const L = classLayout(attributes, methods, stereotype)
  const wTitle = measureTextBox(title, 16).width
  const wStereotype = stereotype ? measureTextBox(`<<${stereotype}>>`, 12).width : 0
  const wAttrs = measureTextBox(attributes, 13).width
  const wMeths = measureTextBox(methods, 13).width
  const width = Math.max(180, Math.ceil(Math.max(wTitle, wStereotype, wAttrs, wMeths)) + 24)
  // Guard against invisible white-on-white boxes from model output.
  const stroke = !style?.strokeColor || /^#f+f$/i.test(style.strokeColor) ? '#1e1e1e' : style.strokeColor
  return {
    ...baseElement(x, y, width, L.contentH, {
      ...style,
      strokeColor: stroke,
      backgroundColor: style?.backgroundColor ?? '#ffffff',
    }),
    type: 'class',
    title,
    attributes,
    methods,
    ...(stereotype ? { stereotype } : {}),
  } as ExcalidrawDataElement
}
