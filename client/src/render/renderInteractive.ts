import type { ExcalidrawDataElement, Point } from '../core/types'
export function renderInteractive(
  ctx: CanvasRenderingContext2D,
  elements: ExcalidrawDataElement[],
  selectedIds: Set<string>,
  scrollX: number,
  scrollY: number,
  zoom: number,
  hover: Point | null
) {
  ctx.save()
  ctx.translate(scrollX, scrollY)
  ctx.scale(zoom, zoom)
  for (const el of elements) {
    if (el.isDeleted) continue
    if (selectedIds.has(el.id)) {
      ctx.strokeStyle = '#4ade80'
      ctx.lineWidth = 2
      ctx.setLineDash([4, 4])
      ctx.strokeRect(el.x - 4, el.y - 4, (el.width || 0) + 8, (el.height || 0) + 8)
      ctx.setLineDash([])
    }
  }
  if (hover) {
    ctx.fillStyle = 'rgba(255,0,0,0.2)'
    ctx.fillRect(hover.x - 8, hover.y - 8, 16, 16)
  }
  ctx.restore()
}
