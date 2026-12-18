import type { ArrowHeadType, ExcalidrawDataElement, Point } from '../core/types'

type RawElement = Record<string, unknown>

function isRecord(value: unknown): value is RawElement {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function pointFrom(value: unknown): Point | null {
  if (Array.isArray(value) && value.length >= 2) {
    const [x, y] = value
    return typeof x === 'number' && Number.isFinite(x) && typeof y === 'number' && Number.isFinite(y)
      ? { x, y }
      : null
  }
  if (isRecord(value)) {
    const { x, y } = value
    return typeof x === 'number' && Number.isFinite(x) && typeof y === 'number' && Number.isFinite(y)
      ? { x, y }
      : null
  }
  return null
}

function bindingFrom(value: unknown): unknown {
  if (!isRecord(value) || typeof value.elementId !== 'string') return null
  const fixedPoint = pointFrom(value.fixedPoint)
  return {
    ...value,
    focus: typeof value.focus === 'number' ? value.focus : fixedPoint?.x ?? 0.5,
    gap: typeof value.gap === 'number' ? value.gap : 0,
    ...(fixedPoint ? { fx: fixedPoint.x, fy: fixedPoint.y } : {}),
  }
}

function arrowHeadFrom(value: unknown): unknown {
  if (value === 'diamond') return 'hollow-diamond'
  if (value === 'triangle') return 'solid-triangle'
  if (
    value === null ||
    value === 'arrow' ||
    value === 'solid-triangle' ||
    value === 'hollow-triangle' ||
    value === 'solid-diamond' ||
    value === 'hollow-diamond'
  ) {
    return value
  }
  return null
}

function normalizeElement(value: unknown): ExcalidrawDataElement | null {
  if (!isRecord(value) || typeof value.id !== 'string') return null
  const type = value.type
  if (
    type !== 'rectangle' &&
    type !== 'diamond' &&
    type !== 'ellipse' &&
    type !== 'arrow' &&
    type !== 'line' &&
    type !== 'freedraw' &&
    type !== 'text' &&
    type !== 'image' &&
    type !== 'frame' &&
    type !== 'class'
  ) {
    return null
  }

  const normalized: RawElement = { ...value }
  if (type === 'arrow' || type === 'line' || type === 'freedraw') {
    if (!Array.isArray(value.points)) return null
    const points = value.points.map(pointFrom)
    if (points.some((point) => point === null)) return null
    normalized.points = points
  }

  if (type === 'arrow') {
    const elbowed = value.elbowed === true
    normalized.routing = elbowed ? 'elbow' : (value.routing ?? 'straight')
    normalized.startBinding = bindingFrom(value.startBinding)
    normalized.endBinding = bindingFrom(value.endBinding)
    normalized.startArrowhead = arrowHeadFrom(value.startArrowhead) as ArrowHeadType | null
    normalized.endArrowhead = arrowHeadFrom(value.endArrowhead) as ArrowHeadType | null
    if (Array.isArray(value.fixedSegments)) {
      const fixedSegments = value.fixedSegments.map((segment) => {
        if (!isRecord(segment) || typeof segment.index !== 'number') return null
        const start = pointFrom(segment.start)
        const end = pointFrom(segment.end)
        return start && end ? { index: segment.index, start, end } : null
      })
      if (fixedSegments.some((segment) => segment === null)) return null
      normalized.fixedSegments = fixedSegments
    }
  } else if (type === 'line') {
    normalized.startBinding = bindingFrom(value.startBinding)
    normalized.endBinding = bindingFrom(value.endBinding)
  }

  return normalized as unknown as ExcalidrawDataElement
}

/** Reads the Excalidraw clipboard envelope while retaining the app's array format. */
export function parseClipboardText(text: string): ExcalidrawDataElement[] | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return null
  }

  if (Array.isArray(parsed)) {
    return parsed.length > 0 && isRecord(parsed[0]) && typeof parsed[0].id === 'string'
      ? (parsed as ExcalidrawDataElement[])
      : null
  }
  if (!isRecord(parsed) || parsed.type !== 'excalidraw/clipboard' || !Array.isArray(parsed.elements)) {
    return null
  }

  const elements = parsed.elements.map(normalizeElement)
  return elements.length > 0 && elements.every((element) => element !== null)
    ? (elements as ExcalidrawDataElement[])
    : null
}
