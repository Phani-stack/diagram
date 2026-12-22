import rough from 'roughjs'
import type { ArrowHeadType, ExcalidrawDataElement } from '../core/types'
import { classLayout, fontStack, measureTextBox, TEXT_FONT } from '../core/elements'
import { getLinePath } from '../core/linePath'
import { getDrawable } from './roughCache'
import { getImage } from './imageCache'
import { gridColor, themedFill, themedStroke, type Theme } from './theme'

const SELECTION_COLOR = '#6965db'
const HANDLE_SIZE = 8

export function elementBox(el: ExcalidrawDataElement) {
  if ('points' in el && el.points && el.points.length > 0 && (el.type === 'line' || el.type === 'arrow' || el.type === 'freedraw')) {
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    for (const p of el.points) {
      const x = p.x + el.x
      const y = p.y + el.y
      if (x < minX) minX = x
      if (y < minY) minY = y
      if (x > maxX) maxX = x
      if (y > maxY) maxY = y
    }
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
  }
  if (el.type === 'class') {
    const L = classLayout(el.attributes, el.methods, el.stereotype)
    return { x: el.x, y: el.y, width: el.width || 0, height: Math.max(el.height || 0, L.contentH) }
  }
  if (el.type === 'text') {
    const box = measureTextBox(el.text ?? '', el.fontSize ?? 20)
    return {
      x: el.x,
      y: el.y,
      width: el.width || box.width,
      height: el.height || box.height,
    }
  }
  return { x: el.x, y: el.y, width: el.width || 0, height: el.height || 0 }
}

export function renderStatic(
  ctx: CanvasRenderingContext2D,
  elements: ExcalidrawDataElement[],
  scrollX: number,
  scrollY: number,
  zoom: number,
  gridEnabled: boolean,
  viewW: number,
  viewH: number,
  selectedIds: Set<string> = new Set(),
  noCacheIds: Set<string> = new Set(),
  background?: string,
  theme: Theme = 'light'
) {
  const canvas = ctx.canvas
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  if (background) {
    ctx.fillStyle = background
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  ctx.save()
  ctx.translate(scrollX, scrollY)
  ctx.scale(zoom, zoom)

  if (gridEnabled) {
    ctx.strokeStyle = gridColor(theme)
    ctx.lineWidth = 1 / zoom
    const step = 20
    const startX = Math.floor(-scrollX / zoom / step) * step
    const startY = Math.floor(-scrollY / zoom / step) * step
    const endX = startX + viewW / zoom + step
    const endY = startY + viewH / zoom + step
    ctx.beginPath()
    for (let x = startX; x <= endX; x += step) {
      ctx.moveTo(x, startY)
      ctx.lineTo(x, endY)
    }
    for (let y = startY; y <= endY; y += step) {
      ctx.moveTo(startX, y)
      ctx.lineTo(endX, y)
    }
    ctx.stroke()
  }

  const rc = rough.canvas(canvas)
  for (const el of elements) {
    if (el.isDeleted) continue
    ctx.save()
    ctx.globalAlpha = (el.opacity ?? 100) / 100
    if (el.type === 'text') {
      if (el.angle) {
        const cx = el.x + (el.width || 0) / 2
        const cy = el.y + (el.height || 0) / 2
        ctx.translate(cx, cy)
        ctx.rotate(el.angle)
        ctx.translate(-cx, -cy)
      }
      const fs = el.fontSize ?? 20
      const lineH = fs * 1.25
      ctx.fillStyle = themedStroke(el.strokeColor, theme)
      const weight = el.bold ? 'bold ' : ''
      const italic = el.italic ? 'italic ' : ''
      ctx.font = `${italic}${weight}${fs}px ${fontStack(el.fontFamily)}`
      ctx.textBaseline = 'top'
      const lines = (el.text ?? '').split('\n')
      lines.forEach((line, i) => {
        ctx.textAlign = el.textAlign ?? 'left'
        let tx = el.x
        if (el.textAlign === 'center') tx = el.x + (el.width || 0) / 2
        else if (el.textAlign === 'right') tx = el.x + (el.width || 0)
        const y = el.y + i * lineH
        ctx.fillText(line, tx, y)
        if (el.underline || el.strike) {
          const w = ctx.measureText(line).width
          let x0 = tx
          if (el.textAlign === 'center') x0 = tx - w / 2
          else if (el.textAlign === 'right') x0 = tx - w
          ctx.strokeStyle = themedStroke(el.strokeColor, theme)
          ctx.lineWidth = Math.max(1, fs / 16)
          if (el.underline) {
            ctx.beginPath()
            ctx.moveTo(x0, y + fs * 1.08)
            ctx.lineTo(x0 + w, y + fs * 1.08)
            ctx.stroke()
          }
          if (el.strike) {
            ctx.beginPath()
            ctx.moveTo(x0, y + fs * 0.55)
            ctx.lineTo(x0 + w, y + fs * 0.55)
            ctx.stroke()
          }
        }
      })
      ctx.textAlign = 'left'
    } else if (el.type === 'class') {
      if (el.angle) {
        const cx = el.x + (el.width || 0) / 2
        const cy = el.y + (el.height || 0) / 2
        ctx.translate(cx, cy)
        ctx.rotate(el.angle)
        ctx.translate(-cx, -cy)
      }
      drawClassBox(ctx, el, theme)
    } else if (el.type === 'line' || el.type === 'arrow') {
      ctx.translate(el.x, el.y)
      const pts = el.points ?? []
      if (el.angle && pts.length > 0) {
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
        const cx = (minX + maxX) / 2
        const cy = (minY + maxY) / 2
        ctx.translate(cx, cy)
        ctx.rotate(el.angle)
        ctx.translate(-cx, -cy)
      }
      if (pts.length >= 2) {
        const path = getLinePath(el)
        ctx.beginPath()
        ctx.moveTo(path[0].x, path[0].y)
        for (let i = 1; i < path.length; i++) ctx.lineTo(path[i].x, path[i].y)
        ctx.strokeStyle = themedStroke(el.strokeColor, theme)
        ctx.lineWidth = el.strokeWidth || 2
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        if (el.strokeStyle === 'dashed') ctx.setLineDash([8, 6])
        else if (el.strokeStyle === 'dotted') ctx.setLineDash([1.5, 4])
        ctx.stroke()
        ctx.setLineDash([])
      }
      if (el.type === 'arrow' && pts.length >= 2) {
        const path = getLinePath(el)
        const from = path[path.length - 2]
        const to = path[path.length - 1]
        const endHead =
          (el as { endArrowhead?: ArrowHeadType | null }).endArrowhead ?? el.arrowHead
        drawArrowHead(ctx, from, to, endHead, themedStroke(el.strokeColor, theme))
        const startHead = (el as { startArrowhead?: ArrowHeadType | null }).startArrowhead
        if (startHead) {
          drawArrowHead(ctx, path[1], path[0], startHead, themedStroke(el.strokeColor, theme))
        }
      }
    } else if (el.type === 'image') {
      const img = getImage((el as { dataUrl?: string }).dataUrl ?? '')
      if (img) {
        if (el.angle) {
          const cx = el.x + (el.width || 0) / 2
          const cy = el.y + (el.height || 0) / 2
          ctx.translate(cx, cy)
          ctx.rotate(el.angle)
          ctx.translate(-cx, -cy)
        }
        ctx.drawImage(img, el.x, el.y, el.width || 0, el.height || 0)
      }
    } else {
      ctx.translate(el.x, el.y)
      if (el.angle) {
        let cw = el.width || 0
        let ch = el.height || 0
        let ox = 0
        let oy = 0
        if (el.type === 'freedraw' && el.points && el.points.length > 0) {
          let minX = Infinity
          let minY = Infinity
          let maxX = -Infinity
          let maxY = -Infinity
          for (const p of el.points) {
            minX = Math.min(minX, p.x)
            minY = Math.min(minY, p.y)
            maxX = Math.max(maxX, p.x)
            maxY = Math.max(maxY, p.y)
          }
          cw = maxX - minX
          ch = maxY - minY
          ox = minX
          oy = minY
        }
        const cx = ox + cw / 2
        const cy = oy + ch / 2
        ctx.translate(cx, cy)
        ctx.rotate(el.angle)
        ctx.translate(-cx, -cy)
      }
      const d = getDrawable(el, noCacheIds.has(el.id), theme)
      if (d) rc.draw(d)
    }
    ctx.restore()
  }

  const sel = elements.filter((el) => !el.isDeleted && selectedIds.has(el.id))
  const pad = 4
  const isLinear = (el: ExcalidrawDataElement) =>
    el.type === 'line' || el.type === 'arrow' || el.type === 'freedraw'
  for (const el of sel) {
    if (isLinear(el)) {
      // Highlight the stroke itself instead of drawing a bounding-box square.
      const path = getLinePath(el)
      if (path.length >= 2) {
        ctx.save()
        ctx.strokeStyle = SELECTION_COLOR
        ctx.globalAlpha = 0.3
        ctx.lineWidth = (el.strokeWidth || 2) + 6 / zoom
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.beginPath()
        ctx.moveTo(el.x + path[0].x, el.y + path[0].y)
        for (let i = 1; i < path.length; i++) ctx.lineTo(el.x + path[i].x, el.y + path[i].y)
        ctx.stroke()
        ctx.restore()
      }
      continue
    }
    const b = elementBox(el)
    ctx.strokeStyle = SELECTION_COLOR
    ctx.lineWidth = 1 / zoom
    ctx.strokeRect(b.x - pad, b.y - pad, b.width + pad * 2, b.height + pad * 2)
  }
  if (sel.length > 0) {
    const hs = HANDLE_SIZE / zoom
    ctx.fillStyle = '#ffffff'
    ctx.strokeStyle = SELECTION_COLOR
    ctx.lineWidth = 1 / zoom
    const branchGroupId =
      sel.length > 1 && sel[0].type === 'arrow' ? sel[0].branchGroupId : undefined
    const branchSelection =
      !!branchGroupId &&
      sel.every((el) => el.type === 'arrow' && el.branchGroupId === branchGroupId)
    if (branchSelection) {
      for (const el of sel) {
        if (el.type !== 'arrow') continue
        const path = getLinePath(el)
        if (path.length < 2) continue
        const end = path[path.length - 1]
        ctx.beginPath()
        ctx.arc(el.x + end.x, el.y + end.y, hs / 2, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
        if (el.routing === 'elbow' && path.length === 4) {
          const bx = el.x + path[1].x
          const by = el.y + (path[1].y + path[2].y) / 2
          ctx.beginPath()
          ctx.arc(bx, by, hs / 2, 0, Math.PI * 2)
          ctx.fill()
          ctx.stroke()
        }
      }
    } else {
      const singleLinear = sel.length === 1 && isLinear(sel[0])
      if (singleLinear) {
        // Endpoint handles for a single line/arrow.
        const el = sel[0]
        const path = getLinePath(el)
        if (path.length >= 2) {
          for (const p of [path[0], path[path.length - 1]]) {
            const hx = el.x + p.x
            const hy = el.y + p.y
            ctx.beginPath()
            ctx.arc(hx, hy, hs / 2, 0, Math.PI * 2)
            ctx.fill()
            ctx.stroke()
          }
          // Bend handle for elbow arrows.
          const routing = (el as { routing?: string }).routing
          if (routing === 'elbow' && path.length === 4) {
            const bx = el.x + path[1].x
            const by = el.y + (path[1].y + path[2].y) / 2
            ctx.beginPath()
            ctx.arc(bx, by, hs / 2, 0, Math.PI * 2)
            ctx.fill()
            ctx.stroke()
          }
        }
      } else {
        const bs = sel.map((el) => elementBox(el))
        const ux = Math.min(...bs.map((b) => b.x))
        const uy = Math.min(...bs.map((b) => b.y))
        const ux1 = Math.max(...bs.map((b) => b.x + b.width))
        const uy1 = Math.max(...bs.map((b) => b.y + b.height))
        const midX = (ux + ux1) / 2
        const midY = (uy + uy1) / 2
        for (const [hx, hy] of [
          [ux - pad, uy - pad],
          [ux1 + pad, uy - pad],
          [ux - pad, uy1 + pad],
          [ux1 + pad, uy1 + pad],
          [midX, uy - pad],
          [midX, uy1 + pad],
          [ux - pad, midY],
          [ux1 + pad, midY],
        ]) {
          ctx.fillRect(hx - hs / 2, hy - hs / 2, hs, hs)
          ctx.strokeRect(hx - hs / 2, hy - hs / 2, hs, hs)
        }
      }
    }
  }

  ctx.restore()
}

function drawClassBox(
  ctx: CanvasRenderingContext2D,
  el: Extract<ExcalidrawDataElement, { type: 'class' }>,
  theme: Theme = 'light'
) {
  const L = classLayout(el.attributes, el.methods, el.stereotype)
  const isStereotyped = !!el.stereotype
  const w = el.width || 180
  const h = Math.max(el.height || 0, L.contentH)
  const stroke = themedStroke(el.strokeColor, theme)
  ctx.fillStyle =
    !el.backgroundColor || el.backgroundColor === 'transparent'
      ? theme === 'dark'
        ? '#1e1e1e'
        : '#ffffff'
      : themedFill(el.backgroundColor, theme)
  ctx.strokeStyle = stroke
  ctx.lineWidth = el.strokeWidth
  ctx.fillRect(el.x, el.y, w, h)
  ctx.strokeRect(el.x, el.y, w, h)
  ctx.beginPath()
  ctx.moveTo(el.x, el.y + L.titleH)
  ctx.lineTo(el.x + w, el.y + L.titleH)
  if (L.methH > 0) {
    ctx.moveTo(el.x, el.y + L.titleH + L.attrsH)
    ctx.lineTo(el.x + w, el.y + L.titleH + L.attrsH)
  }
  ctx.stroke()
  ctx.fillStyle = stroke
  if (isStereotyped) {
    ctx.font = `italic 12px ${TEXT_FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(`<<${el.stereotype}>>`, el.x + w / 2, el.y + 14)
    ctx.font = `bold 15px ${TEXT_FONT}`
    ctx.fillText(el.title, el.x + w / 2, el.y + (18 + L.titleH) / 2)
  } else {
    ctx.font = `bold 15px ${TEXT_FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(el.title, el.x + w / 2, el.y + L.titleH / 2)
  }
  ctx.textAlign = 'left'
  ctx.font = `13px ${TEXT_FONT}`
  const attrLines = el.attributes.split('\n')
  attrLines.forEach((line, i) => {
    ctx.fillText(line, el.x + L.pad + 4, el.y + L.titleH + 6 + i * L.lineH + L.lineH / 2 - 2)
  })
  const methLines = el.methods.split('\n')
  if (L.methH > 0) {
    methLines.forEach((line, i) => {
      ctx.fillText(line, el.x + L.pad + 4, el.y + L.titleH + L.attrsH + 6 + i * L.lineH + L.lineH / 2 - 2)
    })
  }
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  a: { x: number; y: number },
  b: { x: number; y: number },
  head: ArrowHeadType | null | undefined,
  color: string
) {
  if (!head) return
  const angle = Math.atan2(b.y - a.y, b.x - a.x)
  const s = 12
  const ux = Math.cos(angle)
  const uy = Math.sin(angle)
  const px = -uy
  const py = ux
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = 1.5
  if (head === 'solid-triangle' || head === 'hollow-triangle') {
    ctx.beginPath()
    ctx.moveTo(b.x, b.y)
    ctx.lineTo(b.x - s * ux + (s / 2) * px, b.y - s * uy + (s / 2) * py)
    ctx.lineTo(b.x - s * ux - (s / 2) * px, b.y - s * uy - (s / 2) * py)
    ctx.closePath()
    if (head === 'solid-triangle') {
      ctx.fill()
    } else {
      ctx.fillStyle = '#ffffff'
      ctx.fill()
      ctx.stroke()
    }
    return
  }
  if (head === 'solid-diamond' || head === 'hollow-diamond') {
    const mx = b.x - s * ux
    const my = b.y - s * uy
    ctx.beginPath()
    ctx.moveTo(b.x, b.y)
    ctx.lineTo(mx + (s / 2) * px, my + (s / 2) * py)
    ctx.lineTo(b.x - 2 * s * ux, b.y - 2 * s * uy)
    ctx.lineTo(mx - (s / 2) * px, my - (s / 2) * py)
    ctx.closePath()
    if (head === 'solid-diamond') {
      ctx.fill()
    } else {
      ctx.fillStyle = '#ffffff'
      ctx.fill()
      ctx.stroke()
    }
    return
  }
  ctx.beginPath()
  ctx.moveTo(b.x, b.y)
  ctx.lineTo(b.x - s * Math.cos(angle - Math.PI / 6), b.y - s * Math.sin(angle - Math.PI / 6))
  ctx.moveTo(b.x, b.y)
  ctx.lineTo(b.x - s * Math.cos(angle + Math.PI / 6), b.y - s * Math.sin(angle + Math.PI / 6))
  ctx.stroke()
}
