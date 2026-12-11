import type { ExcalidrawDataElement } from '../core/types'
import { elementBox, renderStatic } from '../render/renderStatic'

export interface ExportOptions {
  /** Pixel density multiplier. 3 = high quality. */
  scale?: number
  /** Background color; use 'transparent' for a transparent PNG. */
  background?: string
  /** Padding around the content in scene units. */
  padding?: number
  /** File name (without extension). */
  fileName?: string
}

function timestamp(): string {
  return new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')
}

/**
 * Renders the selected elements (or the whole page when nothing is selected)
 * to a high-resolution PNG and triggers a download.
 * Returns false when there is nothing to export.
 */
export function exportToPng(
  elements: ExcalidrawDataElement[],
  selectedIds: Record<string, true> = {},
  options: ExportOptions = {}
): boolean {
  const { scale = 3, background = '#ffffff', padding = 24, fileName } = options
  const hasSelection = Object.keys(selectedIds).length > 0
  const targets = elements.filter(
    (el) => !el.isDeleted && (!hasSelection || selectedIds[el.id])
  )
  if (targets.length === 0) return false

  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const el of targets) {
    const b = elementBox(el)
    minX = Math.min(minX, b.x)
    minY = Math.min(minY, b.y)
    maxX = Math.max(maxX, b.x + b.width)
    maxY = Math.max(maxY, b.y + b.height)
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return false

  minX -= padding
  minY -= padding
  maxX += padding
  maxY += padding
  const w = Math.max(1, maxX - minX)
  const h = Math.max(1, maxY - minY)

  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(w * scale)
  canvas.height = Math.ceil(h * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) return false

  renderStatic(
    ctx,
    targets,
    -minX * scale,
    -minY * scale,
    scale,
    false,
    w,
    h,
    new Set(),
    new Set(),
    background === 'transparent' ? undefined : background
  )

  const name = `${fileName ?? `diagram-${timestamp()}`}.png`
  canvas.toBlob((blob) => {
    if (!blob) return
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = name
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }, 'image/png')
  return true
}
