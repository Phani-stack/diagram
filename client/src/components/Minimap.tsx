import { useEffect, useRef } from 'react'
import { useAppStore } from '../store/useAppStore'
import { useSceneStore } from '../store/useSceneStore'
import { renderStatic } from '../render/renderStatic'
import { contentBounds } from '../lib/viewport'

const W = 180
const H = 120

export default function Minimap({
  aiOpen = false,
  aiWidth = 0,
}: {
  aiOpen?: boolean
  aiWidth?: number
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const elements = useSceneStore((s) => s.elements)
  const scrollX = useAppStore((s) => s.scrollX)
  const scrollY = useAppStore((s) => s.scrollY)
  const zoom = useAppStore((s) => s.zoom)
  const theme = useAppStore((s) => s.theme)
  const setAppState = useAppStore((s) => s.setAppState)

  const compute = () => {
    const b = contentBounds()
    if (!b) return null
    const cw = Math.max(b.maxX - b.minX, 1)
    const ch = Math.max(b.maxY - b.minY, 1)
    const scale = Math.min(W / cw, H / ch) * 0.9
    const offsetX = (W - cw * scale) / 2 - b.minX * scale
    const offsetY = (H - ch * scale) / 2 - b.minY * scale
    return { scale, offsetX, offsetY }
  }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const dpr = window.devicePixelRatio || 1
    canvas.width = W * dpr
    canvas.height = H * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const c = compute()
    if (!c) {
      ctx.clearRect(0, 0, W, H)
      ctx.fillStyle = theme === 'dark' ? '#121212' : '#ffffff'
      ctx.fillRect(0, 0, W, H)
      return
    }
    const els = elements.filter((e) => !e.isDeleted)
    renderStatic(
      ctx,
      els,
      c.offsetX,
      c.offsetY,
      c.scale,
      false,
      W,
      H,
      new Set(),
      new Set(),
      theme === 'dark' ? '#121212' : '#ffffff',
      theme
    )

    const canvasEl = document.querySelector('canvas')
    const rect = canvasEl?.getBoundingClientRect()
    const viewW = rect?.width ?? window.innerWidth
    const viewH = rect?.height ?? window.innerHeight
    const x0 = -scrollX / zoom
    const y0 = -scrollY / zoom
    const x1 = (viewW - scrollX) / zoom
    const y1 = (viewH - scrollY) / zoom
    ctx.strokeStyle = '#6965db'
    ctx.lineWidth = 1.5
    ctx.strokeRect(
      x0 * c.scale + c.offsetX,
      y0 * c.scale + c.offsetY,
      (x1 - x0) * c.scale,
      (y1 - y0) * c.scale
    )
  }, [elements, scrollX, scrollY, zoom, theme])

  const moveTo = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const c = compute()
    if (!c) return
    const sceneX = (clientX - rect.left - c.offsetX) / c.scale
    const sceneY = (clientY - rect.top - c.offsetY) / c.scale
    const canvasEl = document.querySelector('canvas')
    const r = canvasEl?.getBoundingClientRect()
    const viewW = r?.width ?? window.innerWidth
    const viewH = r?.height ?? window.innerHeight
    setAppState({
      scrollX: viewW / 2 - sceneX * zoom,
      scrollY: viewH / 2 - sceneY * zoom,
    })
  }

  return (
    <div
      className="absolute bottom-4 z-10 rounded-lg overflow-hidden bg-white dark:bg-[#1e1e1e] shadow-[0_0_0_1px_rgba(0,0,0,0.06),0_4px_16px_rgba(0,0,0,0.12)] transition-[right] duration-200"
      style={{ right: aiOpen ? aiWidth + 16 : 16 }}
    >
      <canvas
        ref={canvasRef}
        style={{ width: W, height: H, display: 'block', cursor: 'pointer' }}
        onPointerDown={(e) => {
          ;(e.target as Element).setPointerCapture(e.pointerId)
          moveTo(e.clientX, e.clientY)
        }}
        onPointerMove={(e) => {
          if (e.buttons === 1) moveTo(e.clientX, e.clientY)
        }}
      />
    </div>
  )
}
