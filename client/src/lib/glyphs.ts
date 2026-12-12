import type { ExcalidrawDataElement, Point } from '../core/types'
import { createElement } from '../core/elements'

const STROKE = '#1e1e1e'

function mk(
  type: string,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  points?: Point[]
): ExcalidrawDataElement {
  return createElement(
    type,
    x,
    y,
    w,
    h,
    {
      backgroundColor: fill,
      strokeColor: STROKE,
      strokeWidth: 2,
      fillStyle: 'solid',
      roughness: 1,
    },
    points
  )
}

function line(x1: number, y1: number, x2: number, y2: number): ExcalidrawDataElement {
  return mk('line', x1, y1, 0, 0, 'transparent', [
    { x: 0, y: 0 },
    { x: x2 - x1, y: y2 - y1 },
  ])
}

/**
 * Builds a structural, diagrammatic glyph for a component category inside the
 * box (x, y, w, h). Uses real canvas shapes (cylinders, clouds, racks, etc.)
 * instead of emoji.
 */
export function buildGlyph(
  category: string,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): ExcalidrawDataElement[] {
  const cx = x + w / 2
  const top = y + 6
  const gw = Math.min(w - 24, 96)
  const gx = cx - gw / 2
  const gh = h - 12

  switch (category) {
    case 'Actors': {
      // Person: head + shoulders.
      const head = Math.min(24, gh * 0.34)
      return [
        mk('ellipse', cx - head / 2, top, head, head, color),
        mk('ellipse', cx - gw * 0.32, top + head + 4, gw * 0.64, gh - head - 4, color),
      ]
    }
    case 'Network': {
      // Globe: circle + meridian lines.
      const d = Math.min(gw, gh)
      const gx2 = cx - d / 2
      return [
        mk('ellipse', gx2, top, d, d, color),
        line(gx2, top + d / 2, gx2 + d, top + d / 2),
        line(cx, top, cx, top + d),
        mk('ellipse', gx2 + d * 0.22, top, d * 0.56, d, 'transparent'),
      ]
    }
    case 'Compute': {
      // Server rack: box with horizontal slots.
      const bw = Math.min(gw, 72)
      const bx = cx - bw / 2
      const bh = Math.min(gh, 56)
      const by = top + (gh - bh) / 2
      return [
        mk('rectangle', bx, by, bw, bh, color),
        line(bx + 8, by + bh * 0.28, bx + bw - 8, by + bh * 0.28),
        line(bx + 8, by + bh * 0.52, bx + bw - 8, by + bh * 0.52),
        line(bx + 8, by + bh * 0.76, bx + bw - 8, by + bh * 0.76),
      ]
    }
    case 'Databases': {
      // Cylinder: body + top/bottom ellipses.
      const bw = Math.min(gw, 64)
      const bx = cx - bw / 2
      const eh = 14
      const bh = Math.min(gh - eh, 44)
      return [
        mk('rectangle', bx, top + eh / 2, bw, bh, color),
        mk('ellipse', bx, top, bw, eh, color),
        mk('ellipse', bx, top + bh, bw, eh, color),
      ]
    }
    case 'Storage': {
      // Stack of disks.
      const bw = Math.min(gw, 64)
      const bx = cx - bw / 2
      const sh = Math.min(12, (gh - 8) / 3)
      return [
        mk('rectangle', bx, top, bw, sh, color),
        mk('rectangle', bx, top + sh + 4, bw, sh, color),
        mk('rectangle', bx, top + 2 * (sh + 4), bw, sh, color),
      ]
    }
    case 'Caching': {
      // Cylinder with a bolt.
      const bw = Math.min(gw, 60)
      const bx = cx - bw / 2
      const eh = 12
      const bh = Math.min(gh - eh, 40)
      return [
        mk('rectangle', bx, top + eh / 2, bw, bh, color),
        mk('ellipse', bx, top, bw, eh, color),
        mk('ellipse', bx, top + bh, bw, eh, color),
        line(cx + 6, top + 10, cx - 8, top + 26),
        line(cx - 8, top + 26, cx + 2, top + 26),
        line(cx + 2, top + 26, cx - 6, top + 42),
      ]
    }
    case 'Messaging': {
      // Envelope.
      const bw = Math.min(gw, 68)
      const bx = cx - bw / 2
      const bh = Math.min(gh, 44)
      const by = top + (gh - bh) / 2
      return [
        mk('rectangle', bx, by, bw, bh, color),
        line(bx, by, cx, by + bh * 0.55),
        line(cx, by + bh * 0.55, bx + bw, by),
      ]
    }
    case 'Security': {
      // Shield.
      const bw = Math.min(gw, 56)
      const bx = cx - bw / 2
      const bh = Math.min(gh, 56)
      return [
        mk('line', bx, top, 0, 0, 'transparent', [
          { x: 0, y: 0 },
          { x: bw, y: 0 },
          { x: bw, y: bh * 0.55 },
          { x: bw / 2, y: bh },
          { x: 0, y: bh * 0.55 },
          { x: 0, y: 0 },
        ]),
        line(cx - bw * 0.22, top + bh * 0.42, cx - bw * 0.04, top + bh * 0.6),
        line(cx - bw * 0.04, top + bh * 0.6, cx + bw * 0.26, top + bh * 0.28),
      ]
    }
    case 'Processing': {
      // Gear: circle + teeth.
      const d = Math.min(gw, gh) * 0.62
      const gx2 = cx - d / 2
      const gy2 = top + (gh - d) / 2
      const t = 8
      return [
        mk('ellipse', gx2, gy2, d, d, color),
        mk('rectangle', cx - t / 2, gy2 - t, t, t, color),
        mk('rectangle', cx - t / 2, gy2 + d, t, t, color),
        mk('rectangle', gx2 - t, gy2 + d / 2 - t / 2, t, t, color),
        mk('rectangle', gx2 + d, gy2 + d / 2 - t / 2, t, t, color),
      ]
    }
    case 'Observability': {
      // Bar chart.
      const bw = Math.min(gw, 64)
      const bx = cx - bw / 2
      const base = top + gh
      return [
        mk('rectangle', bx, base - gh * 0.45, bw * 0.24, gh * 0.45, color),
        mk('rectangle', bx + bw * 0.38, base - gh * 0.7, bw * 0.24, gh * 0.7, color),
        mk('rectangle', bx + bw * 0.76, base - gh, bw * 0.24, gh, color),
      ]
    }
    case 'Infrastructure': {
      // Cloud: overlapping ellipses.
      const bw = Math.min(gw, 80)
      const bx = cx - bw / 2
      return [
        mk('ellipse', bx, top + gh * 0.35, bw * 0.5, gh * 0.5, color),
        mk('ellipse', bx + bw * 0.22, top + gh * 0.12, bw * 0.56, gh * 0.62, color),
        mk('ellipse', bx + bw * 0.5, top + gh * 0.35, bw * 0.5, gh * 0.5, color),
      ]
    }
    case 'Reliability': {
      // Shield with check.
      const bw = Math.min(gw, 56)
      const bx = cx - bw / 2
      const bh = Math.min(gh, 56)
      return [
        mk('line', bx, top, 0, 0, 'transparent', [
          { x: 0, y: 0 },
          { x: bw, y: 0 },
          { x: bw, y: bh * 0.55 },
          { x: bw / 2, y: bh },
          { x: 0, y: bh * 0.55 },
          { x: 0, y: 0 },
        ]),
        line(cx - bw * 0.2, top + bh * 0.45, cx, top + bh * 0.62),
        line(cx, top + bh * 0.62, cx + bw * 0.24, top + bh * 0.3),
      ]
    }
    case 'External': {
      // Plug: body + prongs.
      const bw = Math.min(gw, 48)
      const bx = cx - bw / 2
      const bh = Math.min(gh * 0.5, 30)
      const by = top + gh * 0.4
      return [
        mk('rectangle', bx, by, bw, bh, color),
        line(cx - bw * 0.22, by, cx - bw * 0.22, by - 12),
        line(cx + bw * 0.22, by, cx + bw * 0.22, by - 12),
        line(cx, by + bh, cx, by + bh + 12),
      ]
    }
    default:
      return [mk('rectangle', gx, top, gw, gh, color)]
  }
}
