import { useCallback, useEffect, useRef, useState } from 'react'
import type React from 'react'
import { useAppStore } from '../store/useAppStore'
import { useSceneStore } from '../store/useSceneStore'
import { clampZoom } from '../core/math'
import { renderStatic } from '../render/renderStatic'
import { themedFill, themedStroke } from '../render/theme'
import { onImageLoad } from '../render/imageCache'
import { insertImageFile } from '../lib/insertImage'
import { hitTestElement } from '../core/hitTest'
import { snapToObjectEdge } from '../core/snap'
import { getLinePath } from '../core/linePath'
import { cloneElements } from '../core/clone'
import { bindArrowEndpoints, bindingPoint, findBinding, updateBoundArrows } from '../core/binding'
import { createElement, createText, createClass, classLayout, measureTextBox, fontStack } from '../core/elements'
import { parseClipboardText } from '../lib/clipboard'
import type { ArrowElement, ExcalidrawDataElement, Point } from '../core/types'

const DRAW_TOOLS = new Set(['rectangle', 'diamond', 'ellipse', 'line', 'arrow', 'freedraw', 'curve'])
const UML_NODE_TOOLS = new Set(['class', 'abstract', 'interface', 'enum', 'package', 'note'])

let clipboardBuffer: ExcalidrawDataElement[] = []
let pasteCount = 0

type EditField = 'text' | 'title' | 'attributes' | 'methods'
type Box = { x: number; y: number; width: number; height: number }

function bboxOf(el: ExcalidrawDataElement): Box {
  if (
    (el.type === 'line' || el.type === 'arrow' || el.type === 'freedraw') &&
    'points' in el &&
    el.points &&
    el.points.length > 0
  ) {
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    for (const q of el.points) {
      const x = q.x + el.x
      const y = q.y + el.y
      if (x < minX) minX = x
      if (y < minY) minY = y
      if (x > maxX) maxX = x
      if (y > maxY) maxY = y
    }
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
  }
  return { x: el.x, y: el.y, width: el.width || 0, height: el.height || 0 }
}

function boxInside(inner: Box, outer: Box): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  )
}

function unionBox(els: ExcalidrawDataElement[]): Box {
  const bs = els.map((el) => bboxOf(el))
  const x = Math.min(...bs.map((b) => b.x))
  const y = Math.min(...bs.map((b) => b.y))
  return {
    x,
    y,
    width: Math.max(...bs.map((b) => b.x + b.width)) - x,
    height: Math.max(...bs.map((b) => b.y + b.height)) - y,
  }
}

function getGroupMemberIds(
  element: ExcalidrawDataElement,
  elements: ExcalidrawDataElement[]
): string[] {
  const groupIds = new Set(element.groupIds ?? [])
  const branchGroupId = element.type === 'arrow' ? element.branchGroupId : undefined
  if (groupIds.size === 0 && !branchGroupId) return [element.id]
  return elements
    .filter(
      (member) =>
        member.groupIds.some((groupId) => groupIds.has(groupId)) ||
        (!!branchGroupId &&
          member.type === 'arrow' &&
          member.branchGroupId === branchGroupId)
    )
    .map((member) => member.id)
}

function isBranchArrowGroup(elements: ExcalidrawDataElement[]): elements is ArrowElement[] {
  if (elements.length < 2 || elements.some((element) => element.type !== 'arrow')) return false
  const branchGroupId = (elements[0] as ArrowElement).branchGroupId
  return !!branchGroupId && elements.every(
    (element) => element.type === 'arrow' && element.branchGroupId === branchGroupId
  )
}

export default function Canvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const {
    scrollX,
    scrollY,
    zoom,
    activeTool,
    gridEnabled,
    selectedElementIds,
    currentItemStyle,
    currentArrowHead,
    toolLocked,
    setAppState,
    viewOnly,
    theme,
  } = useAppStore()
  const { elements, setElements, updateElement, pushHistory, undo, redo } = useSceneStore()
  const [draft, setDraft] = useState<ExcalidrawDataElement | null>(null)
  const [isPanning, setIsPanning] = useState(false)
  const [isMoving, setIsMoving] = useState(false)
  const [marquee, setMarquee] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null)
  const [isResizing, setIsResizing] = useState(false)
  const [resizeHandle, setResizeHandle] = useState<string | null>(null)
  const [hoverHandle, setHoverHandle] = useState<string | null>(null)
  const [guides, setGuides] = useState<{ x?: number; y?: number }[]>([])
  const resizeState = useRef<{
    handle: 'nw' | 'ne' | 'sw' | 'se' | 'n' | 's' | 'e' | 'w'
    p0: Point
    box: Box
    els: { id: string; snap: ExcalidrawDataElement }[]
    oneDim: 'x' | 'y' | null
    started: boolean
  } | null>(null)
  const [isDraggingEndpoint, setIsDraggingEndpoint] = useState(false)
  const endpointState = useRef<{
    id: string
    which: 'start' | 'end'
    snap: ExcalidrawDataElement
    started: boolean
  } | null>(null)
  const [isBending, setIsBending] = useState(false)
  const bendState = useRef<{
    id: string
    snap: ExcalidrawDataElement
    started: boolean
  } | null>(null)
  const [editing, setEditing] = useState<{
    id: string
    field: EditField
    isNew?: boolean
    x?: number
    y?: number
  } | null>(null)
  const [editValue, setEditValue] = useState('')
  const panState = useRef<{ cx: number; cy: number; sx: number; sy: number } | null>(null)
  const rightClickPanRef = useRef(false)
  const moveState = useRef<{
    items: { id: string; origX: number; origY: number }[]
    arrowSnaps: { arrowId: string; idx: number; orig: Point }[]
    p0: Point
    started: boolean
  } | null>(null)

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return
    const rect = container.getBoundingClientRect()
    const dpr = window.devicePixelRatio || 1
    canvas.width = Math.max(1, Math.round(rect.width * dpr))
    canvas.height = Math.max(1, Math.round(rect.height * dpr))
    canvas.style.width = rect.width + 'px'
    canvas.style.height = rect.height + 'px'
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const editingEl = editing && !editing.isNew ? elements.find((el) => el.id === editing.id) : null
    // Only hide plain text while editing (the overlay replaces it). Classes stay
    // fully visible so the rest of the diagram is not hidden.
    const hideId = editingEl && editingEl.type === 'text' ? editingEl.id : null
    const all = [
      ...elements.filter((el) => el.id !== hideId),
      ...(draft ? [draft] : []),
    ]
    renderStatic(
      ctx,
      all,
      scrollX,
      scrollY,
      zoom,
      gridEnabled,
      rect.width,
      rect.height,
      new Set(Object.keys(selectedElementIds).filter((id) => id !== hideId)),
      draft ? new Set([draft.id]) : new Set(),
      undefined,
      theme
    )
    if (marquee) {
      const x = Math.min(marquee.x0, marquee.x1) * zoom + scrollX
      const y = Math.min(marquee.y0, marquee.y1) * zoom + scrollY
      const w = Math.abs(marquee.x1 - marquee.x0) * zoom
      const h = Math.abs(marquee.y1 - marquee.y0) * zoom
      ctx.save()
      ctx.fillStyle = 'rgba(105, 101, 219, 0.08)'
      ctx.strokeStyle = '#6965db'
      ctx.lineWidth = 1
      ctx.setLineDash([4, 4])
      ctx.fillRect(x, y, w, h)
      ctx.strokeRect(x, y, w, h)
      ctx.restore()
    }
    if (guides.length > 0) {
      ctx.save()
      ctx.strokeStyle = '#e03131'
      ctx.lineWidth = 1 / zoom
      ctx.setLineDash([4, 4])
      for (const g of guides) {
        if (g.x !== undefined) {
          const sx = g.x * zoom + scrollX
          ctx.beginPath()
          ctx.moveTo(sx, 0)
          ctx.lineTo(sx, rect.height)
          ctx.stroke()
        }
        if (g.y !== undefined) {
          const sy = g.y * zoom + scrollY
          ctx.beginPath()
          ctx.moveTo(0, sy)
          ctx.lineTo(rect.width, sy)
          ctx.stroke()
        }
      }
      ctx.restore()
    }
  }, [elements, draft, scrollX, scrollY, zoom, gridEnabled, selectedElementIds, marquee, editing, guides, theme])

  useEffect(() => {
    draw()
  }, [draw])

  useEffect(() => onImageLoad(() => draw()), [draw])

  useEffect(() => {
    window.addEventListener('resize', draw)
    return () => window.removeEventListener('resize', draw)
  }, [draw])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = canvas.getBoundingClientRect()
      const sx = e.clientX - rect.left
      const sy = e.clientY - rect.top
      if (e.ctrlKey || e.metaKey) {
        const factor = e.deltaY > 0 ? 0.9 : 1.1
        const newZoom = clampZoom(zoom * factor)
        const sceneX = (sx - scrollX) / zoom
        const sceneY = (sy - scrollY) / zoom
        setAppState({
          zoom: newZoom,
          scrollX: sx - sceneX * newZoom,
          scrollY: sy - sceneY * newZoom,
        })
      } else {
        setAppState({ scrollX: scrollX - e.deltaX, scrollY: scrollY - e.deltaY })
      }
    }
    canvas.addEventListener('wheel', onWheel, { passive: false })
    return () => canvas.removeEventListener('wheel', onWheel)
  }, [zoom, scrollX, scrollY, setAppState])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (viewOnly) return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      if (e.ctrlKey || e.metaKey) {
        const k = e.key.toLowerCase()
        if (k === 'z') {
          e.preventDefault()
          if (e.shiftKey) redo()
          else undo()
        } else if (k === 'y') {
          e.preventDefault()
          redo()
        } else if (k === 'a') {
          e.preventDefault()
          const sel: Record<string, true> = {}
          for (const el of elements) if (!el.isDeleted) sel[el.id] = true
          setAppState({ activeTool: 'select', selectedElementIds: sel })
        } else if (k === 'c') {
          const sel = elements.filter((el) => selectedElementIds[el.id] && !el.isDeleted)
          if (sel.length > 0) {
            clipboardBuffer = JSON.parse(JSON.stringify(sel))
            pasteCount = 0
            try {
              navigator.clipboard?.writeText(JSON.stringify(clipboardBuffer))
            } catch {
              /* clipboard unavailable */
            }
          }
        } else if (k === 'd') {
          e.preventDefault()
          const sel = elements.filter((el) => selectedElementIds[el.id] && !el.isDeleted)
          if (sel.length > 0) {
            pushHistory()
            const clones = cloneElements(sel, 10, 10)
            setElements([...useSceneStore.getState().elements, ...clones])
            const selMap: Record<string, true> = {}
            clones.forEach((c) => {
              selMap[c.id] = true
            })
            setAppState({ selectedElementIds: selMap })
          }
        } else if (k === 'v') {
          e.preventDefault()
          const pasteOffset = 10 * ++pasteCount
          const pasteElements = (els: ExcalidrawDataElement[]) => {
            if (!els.length) return
            pushHistory()
            const clones = cloneElements(els, pasteOffset, pasteOffset)
            setElements([...useSceneStore.getState().elements, ...clones])
            const selMap: Record<string, true> = {}
            clones.forEach((c) => {
              selMap[c.id] = true
            })
            setAppState({ selectedElementIds: selMap })
          }
          const pasteInternal = () => pasteElements(clipboardBuffer)
          if (navigator.clipboard?.readText) {
            navigator.clipboard
              .readText()
              .then((txt) => {
                const parsed = parseClipboardText(txt)
                if (parsed) pasteElements(parsed)
                else pasteInternal()
              })
              .catch(pasteInternal)
          } else {
            pasteInternal()
          }
        }
        return
      }
      switch (e.key.toLowerCase()) {
        case 'v':
        case '1':
          setAppState({ activeTool: 'select' })
          break
        case 'h':
          setAppState({ activeTool: 'hand' })
          break
        case 'r':
        case '2':
          setAppState({ activeTool: 'rectangle' })
          break
        case 'd':
        case '3':
          setAppState({ activeTool: 'diamond' })
          break
        case 'o':
        case '4':
          setAppState({ activeTool: 'ellipse' })
          break
        case 'a':
        case '5':
          setAppState({ activeTool: 'arrow' })
          break
        case 'l':
        case '6':
          setAppState({ activeTool: 'line' })
          break
        case 'p':
        case '7':
          setAppState({ activeTool: 'freedraw' })
          break
        case 't':
        case '8':
          setAppState({ activeTool: 'text' })
          break
        case 'e':
        case '0':
          setAppState({ activeTool: 'eraser' })
          break
        case 'c':
        case '9':
          setAppState({ activeTool: 'class' })
          break
        case 'escape':
          setDraft(null)
          setEditing(null)
          setAppState({ activeTool: 'select', selectedElementIds: {} })
          break
        case 'delete':
        case 'backspace': {
          const ids = Object.keys(selectedElementIds)
          if (ids.length === 0) break
          e.preventDefault()
          pushHistory()
          setElements(
            elements.map((el) =>
              ids.includes(el.id)
                ? { ...el, isDeleted: true, version: el.version + 1, updated: Date.now() }
                : el
            )
          )
          setAppState({ selectedElementIds: {} })
          break
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedElementIds, elements, setAppState, setElements, pushHistory, undo, redo])

  useEffect(() => {
    if (viewOnly) return
    const onPaste = (e: ClipboardEvent) => {
      const files = e.clipboardData?.files
      if (!files || files.length === 0) return
      const image = Array.from(files).find((f) => f.type.startsWith('image/'))
      if (image) {
        e.preventDefault()
        insertImageFile(image)
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [viewOnly])

  const toScene = (clientX: number, clientY: number): Point => {
    const rect = canvasRef.current!.getBoundingClientRect()
    return {
      x: (clientX - rect.left - scrollX) / zoom,
      y: (clientY - rect.top - scrollY) / zoom,
    }
  }

  const startMove = (ids: string[], p: Point) => {
    const idSet = new Set(ids)
    const origBoxes: { id: string; box: Box }[] = []
    for (const el of elements) {
      if (!el.isDeleted && idSet.has(el.id)) origBoxes.push({ id: el.id, box: bboxOf(el) })
    }
    const arrowSnaps: { arrowId: string; idx: number; orig: Point }[] = []
    for (const el of elements) {
      if (el.isDeleted || idSet.has(el.id)) continue
      if ((el.type === 'arrow' || el.type === 'line') && el.points) {
        el.points.forEach((pt: Point, idx: number) => {
          const wx = el.x + pt.x
          const wy = el.y + pt.y
          for (const ob of origBoxes) {
            const b = ob.box
            if (wx >= b.x - 6 && wx <= b.x + b.width + 6 && wy >= b.y - 6 && wy <= b.y + b.height + 6) {
              arrowSnaps.push({ arrowId: el.id, idx, orig: { x: pt.x, y: pt.y } })
              break
            }
          }
        })
      }
    }
    moveState.current = {
      items: ids.map((id) => {
        const el = elements.find((e2) => e2.id === id)!
        return { id, origX: el.x, origY: el.y }
      }),
      arrowSnaps,
      p0: p,
      started: false,
    }
    setIsMoving(true)
  }

  const onPointerDown = (e: React.PointerEvent) => {
    if (editing) {
      commitEdit()
    }
    ;(e.target as Element).setPointerCapture?.(e.pointerId)
    if (viewOnly) {
      // View-only: any drag pans the canvas; no editing.
      panState.current = { cx: e.clientX, cy: e.clientY, sx: scrollX, sy: scrollY }
      setIsPanning(true)
      return
    }
    if (e.button === 2) {
      rightClickPanRef.current = true
      if (activeTool !== 'hand') {
        setAppState({ previousTool: activeTool, activeTool: 'hand' })
      }
    }
    if (e.button === 1 || e.button === 2 || e.altKey || activeTool === 'hand') {
      panState.current = { cx: e.clientX, cy: e.clientY, sx: scrollX, sy: scrollY }
      setIsPanning(true)
      return
    }
    if (e.button !== 0) return
    const p = toScene(e.clientX, e.clientY)
    if (activeTool === 'select' || activeTool === 'eraser') {
      const selEls: ExcalidrawDataElement[] = elements.filter(
        (el) => selectedElementIds[el.id] && !el.isDeleted
      )
      if (activeTool === 'select' && !e.shiftKey) {
        if (selEls.length > 0) {
          const tol = 10 / zoom
          const branchSelection = isBranchArrowGroup(selEls)
          const editableLinear =
            branchSelection
              ? selEls
              : selEls.length === 1 &&
                  (selEls[0].type === 'line' || selEls[0].type === 'arrow')
                ? selEls
                : []
          for (const el of editableLinear) {
            const pts = (el as { points?: Point[] }).points ?? []
            if (pts.length >= 2) {
              const start = { x: el.x + pts[0].x, y: el.y + pts[0].y }
              const end = {
                x: el.x + pts[pts.length - 1].x,
                y: el.y + pts[pts.length - 1].y,
              }
              if (!branchSelection && Math.hypot(p.x - start.x, p.y - start.y) <= 14 / zoom) {
                endpointState.current = {
                  id: el.id,
                  which: 'start',
                  snap: JSON.parse(JSON.stringify(el)),
                  started: false,
                }
                setIsDraggingEndpoint(true)
                return
              }
              if (Math.hypot(p.x - end.x, p.y - end.y) <= 14 / zoom) {
                endpointState.current = {
                  id: el.id,
                  which: 'end',
                  snap: JSON.parse(JSON.stringify(el)),
                  started: false,
                }
                setIsDraggingEndpoint(true)
                return
              }
              // Bend handle for elbow arrows.
              const routing = (el as { routing?: string }).routing
              if (routing === 'elbow') {
                const path = getLinePath(el)
                if (path.length === 4) {
                  const bx = el.x + path[1].x
                  const by = el.y + (path[1].y + path[2].y) / 2
                  if (Math.hypot(p.x - bx, p.y - by) <= 14 / zoom) {
                    bendState.current = {
                      id: el.id,
                      snap: JSON.parse(JSON.stringify(el)),
                      started: false,
                    }
                    setIsBending(true)
                    return
                  }
                }
              }
            }
          }
          if (!branchSelection) {
            const box = unionBox(selEls)
            const midX = box.x + box.width / 2
            const midY = box.y + box.height / 2
            const handles: {
              h: 'nw' | 'ne' | 'sw' | 'se' | 'n' | 's' | 'e' | 'w'
              cx: number
              cy: number
            }[] = [
              { h: 'nw', cx: box.x, cy: box.y },
              { h: 'ne', cx: box.x + box.width, cy: box.y },
              { h: 'sw', cx: box.x, cy: box.y + box.height },
              { h: 'se', cx: box.x + box.width, cy: box.y + box.height },
              { h: 'n', cx: midX, cy: box.y },
              { h: 's', cx: midX, cy: box.y + box.height },
              { h: 'w', cx: box.x, cy: midY },
              { h: 'e', cx: box.x + box.width, cy: midY },
            ]
            for (const c of handles) {
              if (Math.abs(p.x - c.cx) <= tol && Math.abs(p.y - c.cy) <= tol) {
                resizeState.current = {
                  handle: c.h,
                  p0: p,
                  box,
                  els: selEls.map((el) => ({ id: el.id, snap: JSON.parse(JSON.stringify(el)) })),
                  oneDim: box.width < 4 ? 'x' : box.height < 4 ? 'y' : null,
                  started: false,
                }
                setResizeHandle(c.h)
                setIsResizing(true)
                return
              }
            }
          }
        }
      }
      let hit: ExcalidrawDataElement | null = null
      for (let i = elements.length - 1; i >= 0; i--) {
        const el = elements[i]
        if (el.isDeleted) continue
        if (hitTestElement(el, p, 4 / zoom)) {
          hit = el
          break
        }
      }
      if (!hit) {
        if (activeTool === 'select') {
          const insideSel = selEls.find((el) => {
            if (el.type === 'arrow' || el.type === 'line' || el.type === 'freedraw') return false
            const b = bboxOf(el)
            return (
              p.x >= b.x - 2 &&
              p.x <= b.x + b.width + 2 &&
              p.y >= b.y - 2 &&
              p.y <= b.y + b.height + 2
            )
          })
          if (insideSel && !e.shiftKey) {
            startMove(Object.keys(selectedElementIds), p)
            return
          }
          setAppState({ selectedElementIds: {} })
          setMarquee({ x0: p.x, y0: p.y, x1: p.x, y1: p.y })
        }
        return
      }
      if (activeTool === 'eraser') {
        pushHistory()
        const erasedIds = new Set(getGroupMemberIds(hit, elements))
        setElements(
          elements.map((el) =>
            erasedIds.has(el.id)
              ? { ...el, isDeleted: true, version: el.version + 1, updated: Date.now() }
              : el
          )
        )
        setAppState({ selectedElementIds: {} })
        return
      }
      if (e.shiftKey) {
        const sel = { ...selectedElementIds }
        const memberIds = getGroupMemberIds(hit, elements)
        const removeGroup = memberIds.every((id) => sel[id])
        memberIds.forEach((id) => {
          if (removeGroup) delete sel[id]
          else sel[id] = true
        })
        setAppState({ selectedElementIds: sel })
        return
      }
      const alreadySelected = !!selectedElementIds[hit.id]
      const memberIds = getGroupMemberIds(hit, elements)
      const ids = alreadySelected ? Object.keys(selectedElementIds) : memberIds
      if (!alreadySelected) {
        const groupSelection: Record<string, true> = {}
        memberIds.forEach((id) => {
          groupSelection[id] = true
        })
        setAppState({ selectedElementIds: groupSelection })
      }
      startMove(ids, p)
      return
    }
    if (activeTool === 'text') {
      setEditing({ id: '', field: 'text', isNew: true, x: p.x, y: p.y })
      setEditValue('')
      setAppState({ activeTool: 'select' })
      return
    }
    if (DRAW_TOOLS.has(activeTool) || UML_NODE_TOOLS.has(activeTool)) {
      if (activeTool === 'note') {
        const t = createText(p.x, p.y, 'Note', { strokeColor: currentItemStyle.strokeColor })
        const box = measureTextBox('Note', 20)
        setDraft({ ...t, width: box.width, height: box.height })
      } else if (UML_NODE_TOOLS.has(activeTool)) {
        const stereotype = activeTool === 'class' ? undefined : activeTool
        const title =
          activeTool === 'interface'
            ? 'InterfaceName'
            : activeTool === 'abstract'
              ? 'AbstractClass'
              : activeTool === 'enum'
                ? 'EnumName'
                : activeTool === 'package'
                  ? 'PackageName'
                  : 'ClassName'
        const attrs = activeTool === 'enum' ? 'VALUE1\nVALUE2' : '+ attribute: type'
        const meths = activeTool === 'enum' ? '' : '+ method()'
        setDraft(
          createClass(
            title,
            attrs,
            meths,
            p.x,
            p.y,
            {
              strokeColor: currentItemStyle.strokeColor,
              backgroundColor: currentItemStyle.backgroundColor,
              strokeStyle: currentItemStyle.strokeStyle,
              strokeWidth: currentItemStyle.strokeWidth,
              fillStyle: currentItemStyle.fillStyle,
              roughness: currentItemStyle.roughness,
            },
            stereotype
          )
        )
      } else {
        setDraft(
          createElement(activeTool === 'curve' ? 'freedraw' : activeTool, p.x, p.y, 0, 0, {
            strokeColor: currentItemStyle.strokeColor,
            backgroundColor: currentItemStyle.backgroundColor,
            strokeStyle: currentItemStyle.strokeStyle,
            strokeWidth: currentItemStyle.strokeWidth,
            fillStyle: currentItemStyle.fillStyle,
            roughness: currentItemStyle.roughness,
            arrowHead: currentArrowHead,
          })
        )
      }
    }
  }

  const onPointerMove = (e: React.PointerEvent) => {
    // Hover cursor over resize handles (before any drag starts).
    if (
      !isPanning &&
      !isDraggingEndpoint &&
      !marquee &&
      !isResizing &&
      !isMoving &&
      !draft &&
      activeTool === 'select' &&
      !viewOnly
    ) {
      const selEls = elements.filter((el) => selectedElementIds[el.id] && !el.isDeleted)
      let found: string | null = null
      if (selEls.length > 0) {
        const box = unionBox(selEls)
        const tol = 10 / zoom
        const p = toScene(e.clientX, e.clientY)
        const midX = box.x + box.width / 2
        const midY = box.y + box.height / 2
        const handles: { h: string; cx: number; cy: number }[] = [
          { h: 'nw', cx: box.x, cy: box.y },
          { h: 'ne', cx: box.x + box.width, cy: box.y },
          { h: 'sw', cx: box.x, cy: box.y + box.height },
          { h: 'se', cx: box.x + box.width, cy: box.y + box.height },
          { h: 'n', cx: midX, cy: box.y },
          { h: 's', cx: midX, cy: box.y + box.height },
          { h: 'w', cx: box.x, cy: midY },
          { h: 'e', cx: box.x + box.width, cy: midY },
        ]
        for (const c of handles) {
          if (Math.abs(p.x - c.cx) <= tol && Math.abs(p.y - c.cy) <= tol) {
            found = c.h
            break
          }
        }
      }
      setHoverHandle(found)
    }
    if (isPanning && panState.current) {
      setAppState({
        scrollX: panState.current.sx + (e.clientX - panState.current.cx),
        scrollY: panState.current.sy + (e.clientY - panState.current.cy),
      })
      return
    }
    if (isDraggingEndpoint && endpointState.current) {
      const st = endpointState.current
      const p = toScene(e.clientX, e.clientY)
      if (!st.started) {
        st.started = true
        pushHistory()
      }
      const snap = st.snap as ExcalidrawDataElement & { points?: Point[] }
      const pts = snap.points ?? []
      const elementsNow = useSceneStore.getState().elements
      const threshold = 24 / zoom
      const binding = findBinding(p, elementsNow, st.id, threshold)
      let snapped = snapToObjectEdge(p, elementsNow, st.id, threshold)
      if (binding) {
        const shape = elementsNow.find((el) => el.id === binding.elementId)
        if (shape) snapped = bindingPoint(shape, binding)
      }
      const newPts = pts.map((pt, i) => {
        if (st.which === 'start' && i === 0) return { x: snapped.x - snap.x, y: snapped.y - snap.y }
        if (st.which === 'end' && i === pts.length - 1)
          return { x: snapped.x - snap.x, y: snapped.y - snap.y }
        return pt
      })
      setElements(
        useSceneStore
          .getState()
          .elements.map((el) => {
            if (el.id !== st.id) return el
            const patch: Record<string, unknown> = { points: newPts }
            if (st.which === 'start') patch.startBinding = binding
            else patch.endBinding = binding
            return { ...el, ...patch, version: el.version + 1, updated: Date.now() } as typeof el
          })
      )
      return
    }
    if (isBending && bendState.current) {
      const st = bendState.current
      const p = toScene(e.clientX, e.clientY)
      if (!st.started) {
        st.started = true
        pushHistory()
      }
      const snap = st.snap as ExcalidrawDataElement & { points?: Point[] }
      const pts = snap.points ?? []
      if (pts.length >= 2) {
        const bendX = p.x - snap.x
        setElements(
          useSceneStore
            .getState()
            .elements.map((el) =>
              el.id === st.id
                ? ({ ...el, bend: bendX, version: el.version + 1, updated: Date.now() } as typeof el)
                : el
            )
        )
      }
      return
    }
    if (marquee) {
      const p = toScene(e.clientX, e.clientY)
      setMarquee({ ...marquee, x1: p.x, y1: p.y })
      return
    }
    if (isResizing && resizeState.current) {
      const m = resizeState.current
      const p = toScene(e.clientX, e.clientY)
      if (!m.started) {
        m.started = true
        pushHistory()
      }
      const dx = p.x - m.p0.x
      const dy = p.y - m.p0.y
      let nx0 = m.box.x
      let ny0 = m.box.y
      let nx1 = m.box.x + m.box.width
      let ny1 = m.box.y + m.box.height
      if (m.handle.includes('w')) nx0 += dx
      if (m.handle.includes('e')) nx1 += dx
      if (m.handle.includes('n')) ny0 += dy
      if (m.handle.includes('s')) ny1 += dy
      const MIN = 2
      if (nx1 - nx0 < MIN) {
        if (m.handle.includes('w')) nx0 = nx1 - MIN
        else nx1 = nx0 + MIN
      }
      if (ny1 - ny0 < MIN) {
        if (m.handle.includes('n')) ny0 = ny1 - MIN
        else ny1 = ny0 + MIN
      }
      const ffx = m.oneDim === 'x' ? 1 : (nx1 - nx0) / m.box.width
      const ffy = m.oneDim === 'y' ? 1 : (ny1 - ny0) / m.box.height
      const fresh = useSceneStore.getState().elements
      const resizedIds = new Set(m.els.map((s) => s.id))
      const resized = fresh.map((el) => {
        const snap = m.els.find((s) => s.id === el.id)?.snap
        if (!snap) return el
        const nx = nx0 + (snap.x - m.box.x) * ffx
        const ny = ny0 + (snap.y - m.box.y) * ffy
        if (snap.type === 'line' || snap.type === 'arrow' || snap.type === 'freedraw') {
          const pts = (snap.points || []).map((pt) => ({
            x: pt.x * ffx,
            y: pt.y * ffy,
          }))
          const bend = (snap as { bend?: number }).bend
          return {
            ...el,
            x: nx,
            y: ny,
            points: pts,
            ...(bend !== undefined ? { bend: bend * ffx } : {}),
            version: el.version + 1,
            updated: Date.now(),
          }
        }
        if (snap.type === 'text') {
          return {
            ...el,
            x: nx,
            y: ny,
            width: Math.max(4, (snap.width || 0) * ffx),
            height: Math.max(8, (snap.height || 0) * ffy),
            fontSize: Math.max(6, Math.round((snap.fontSize ?? 20) * ffy)),
            version: el.version + 1,
            updated: Date.now(),
          }
        }
        return {
          ...el,
          x: nx,
          y: ny,
          width: Math.max(2, (snap.width || 0) * ffx),
          height: Math.max(2, (snap.height || 0) * ffy),
          version: el.version + 1,
          updated: Date.now(),
        }
      })
      setElements(updateBoundArrows(resized, resizedIds))
      return
    }
    if (isMoving && moveState.current) {
      const m = moveState.current
      const p = toScene(e.clientX, e.clientY)
      let dx = p.x - m.p0.x
      let dy = p.y - m.p0.y
      if (!m.started) {
        if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return
        m.started = true
        pushHistory()
      }
      const fresh = useSceneStore.getState().elements
      const movedIds = new Set(m.items.map((it) => it.id))

      // Alignment snapping against other elements.
      let mMinX = Infinity
      let mMinY = Infinity
      let mMaxX = -Infinity
      let mMaxY = -Infinity
      for (const it of m.items) {
        const el = fresh.find((e) => e.id === it.id)
        if (!el) continue
        const b = bboxOf(el)
        mMinX = Math.min(mMinX, b.x + dx)
        mMinY = Math.min(mMinY, b.y + dy)
        mMaxX = Math.max(mMaxX, b.x + b.width + dx)
        mMaxY = Math.max(mMaxY, b.y + b.height + dy)
      }
      const tol = 6 / zoom
      const others = fresh.filter((el) => !el.isDeleted && !movedIds.has(el.id))
      let bestDx = 0
      let bestDxDist = tol + 1
      let bestDy = 0
      let bestDyDist = tol + 1
      for (const o of others) {
        const ob = bboxOf(o)
        const pairsX: [number, number][] = [
          [mMinX, ob.x],
          [mMaxX, ob.x + ob.width],
          [(mMinX + mMaxX) / 2, ob.x + ob.width / 2],
        ]
        for (const [mv, ov] of pairsX) {
          const d = Math.abs(mv - ov)
          if (d <= tol && d < bestDxDist) {
            bestDxDist = d
            bestDx = ov - mv
          }
        }
        const pairsY: [number, number][] = [
          [mMinY, ob.y],
          [mMaxY, ob.y + ob.height],
          [(mMinY + mMaxY) / 2, ob.y + ob.height / 2],
        ]
        for (const [mv, ov] of pairsY) {
          const d = Math.abs(mv - ov)
          if (d <= tol && d < bestDyDist) {
            bestDyDist = d
            bestDy = ov - mv
          }
        }
      }
      dx += bestDx
      dy += bestDy

      const newGuides: { x?: number; y?: number }[] = []
      if (bestDxDist <= tol) {
        const sMinX = mMinX + bestDx
        const sMaxX = mMaxX + bestDx
        const sCx = (mMinX + mMaxX) / 2 + bestDx
        for (const o of others) {
          const ob = bboxOf(o)
          if (
            Math.abs(sMinX - ob.x) < 0.5 ||
            Math.abs(sMaxX - (ob.x + ob.width)) < 0.5 ||
            Math.abs(sCx - (ob.x + ob.width / 2)) < 0.5
          ) {
            newGuides.push({ x: ob.x + ob.width / 2 })
          }
        }
      }
      if (bestDyDist <= tol) {
        const sMinY = mMinY + bestDy
        const sMaxY = mMaxY + bestDy
        const sCy = (mMinY + mMaxY) / 2 + bestDy
        for (const o of others) {
          const ob = bboxOf(o)
          if (
            Math.abs(sMinY - ob.y) < 0.5 ||
            Math.abs(sMaxY - (ob.y + ob.height)) < 0.5 ||
            Math.abs(sCy - (ob.y + ob.height / 2)) < 0.5
          ) {
            newGuides.push({ y: ob.y + ob.height / 2 })
          }
        }
      }
      setGuides(newGuides)

      const moved = fresh.map((el) => {
        if (el.isDeleted) return el
        const item = m.items.find((it) => it.id === el.id)
        if (item) {
          return {
            ...el,
            x: item.origX + dx,
            y: item.origY + dy,
            version: el.version + 1,
            updated: Date.now(),
          }
        }
        const snaps = m.arrowSnaps.filter((s) => s.arrowId === el.id)
        if (snaps.length > 0 && el.points) {
          const pts = el.points.map((pt: Point, i: number) => {
            const s = snaps.find((sn) => sn.idx === i)
            return s ? { x: s.orig.x + dx, y: s.orig.y + dy } : pt
          })
          return { ...el, points: pts, version: el.version + 1, updated: Date.now() }
        }
        return el
      })
      setElements(updateBoundArrows(moved, movedIds))
      return
    }
    if (!draft) return
    const p = toScene(e.clientX, e.clientY)
    if (draft.type === 'freedraw') {
      const pts = [...(draft.points ?? []), { x: p.x - draft.x, y: p.y - draft.y }]
      setDraft({ ...draft, points: pts })
    } else if (draft.type === 'line' || draft.type === 'arrow') {
      const snapped = snapToObjectEdge(p, elements, draft.id, 24 / zoom)
      setDraft({
        ...draft,
        points: [
          { x: 0, y: 0 },
          { x: snapped.x - draft.x, y: snapped.y - draft.y },
        ],
      })
    } else if (
      draft.type === 'rectangle' ||
      draft.type === 'diamond' ||
      draft.type === 'ellipse' ||
      draft.type === 'class'
    ) {
      setDraft({
        ...draft,
        x: Math.min(draft.x, p.x),
        y: Math.min(draft.y, p.y),
        width: Math.abs(p.x - draft.x),
        height: Math.abs(p.y - draft.y),
      })
    }
  }

  const onPointerUp = () => {
    if (isDraggingEndpoint) {
      setIsDraggingEndpoint(false)
      endpointState.current = null
      return
    }
    if (isBending) {
      setIsBending(false)
      bendState.current = null
      return
    }
    if (isPanning) {
      if (rightClickPanRef.current) {
        rightClickPanRef.current = false
        const prev = useAppStore.getState().previousTool
        if (prev && prev !== 'hand') {
          setAppState({ activeTool: prev })
        }
      }
      setIsPanning(false)
      panState.current = null
      return
    }
    if (marquee) {
      const rect: Box = {
        x: Math.min(marquee.x0, marquee.x1),
        y: Math.min(marquee.y0, marquee.y1),
        width: Math.abs(marquee.x1 - marquee.x0),
        height: Math.abs(marquee.y1 - marquee.y0),
      }
      setMarquee(null)
      if (rect.width < 2 && rect.height < 2) {
        setAppState({ selectedElementIds: {} })
        return
      }
      const sel: Record<string, true> = {}
      for (const el of elements) {
        if (el.isDeleted) continue
        if (boxInside(bboxOf(el), rect)) sel[el.id] = true
      }
      setAppState({ selectedElementIds: sel })
      return
    }
    if (isResizing) {
      setIsResizing(false)
      setResizeHandle(null)
      resizeState.current = null
      return
    }
    if (isMoving) {
      const movedIds = new Set(moveState.current?.items.map((it) => it.id) ?? [])
      setIsMoving(false)
      moveState.current = null
      setGuides([])
      if (movedIds.size > 0) {
        const els = useSceneStore.getState().elements
        const rebound = els.map((el) => {
          if (!movedIds.has(el.id)) return el
          if (el.type !== 'arrow' && el.type !== 'line') return el
          return bindArrowEndpoints(el, els, 24 / zoom)
        })
        setElements(rebound)
      }
      return
    }
    if (!draft) return
    let el = draft
    if (el.type === 'freedraw' && el.points && el.points.length > 1) {
      let minX = Infinity
      let minY = Infinity
      let maxX = -Infinity
      let maxY = -Infinity
      for (const q of el.points) {
        if (q.x < minX) minX = q.x
        if (q.y < minY) minY = q.y
        if (q.x > maxX) maxX = q.x
        if (q.y > maxY) maxY = q.y
      }
      el = {
        ...el,
        x: el.x + minX,
        y: el.y + minY,
        width: maxX - minX,
        height: maxY - minY,
        points: el.points.map((q) => ({ x: q.x - minX, y: q.y - minY })),
      }
    }
    if (el.type === 'class') {
      const L = classLayout(el.attributes, el.methods, el.stereotype)
      el = { ...el, width: Math.max(180, el.width), height: Math.max(L.contentH, el.height) }
    }
    const isEmptyShape =
      (el.type === 'rectangle' || el.type === 'diamond' || el.type === 'ellipse' || el.type === 'class') &&
      (el.width < 2 || el.height < 2)
    const isStrokeType = el.type === 'line' || el.type === 'arrow' || el.type === 'freedraw'
    const isEmptyStroke = isStrokeType && (!('points' in el) || (el.points?.length ?? 0) < 2)
    setDraft(null)
    if (isEmptyShape || isEmptyStroke) return
    if (el.type === 'arrow' || el.type === 'line') {
      el = bindArrowEndpoints(el, elements, 24 / zoom)
    }
    pushHistory()
    setElements([...elements, el])
    // New objects start from defaults — do not inherit the last edited style.
    setAppState({ currentItemStyle: {}, currentArrowHead: 'arrow' })
    if (el.type === 'class') {
      setAppState({ activeTool: toolLocked ? 'class' : 'select', selectedElementIds: { [el.id]: true } })
      setEditing({ id: el.id, field: 'title' })
      setEditValue(el.title)
    } else if (toolLocked) {
      setAppState({ selectedElementIds: {} })
    } else {
      setAppState({ activeTool: 'select', selectedElementIds: { [el.id]: true } })
    }
  }

  const onDoubleClick = (e: React.MouseEvent) => {
    if (viewOnly || activeTool !== 'select') return
    const p = toScene(e.clientX, e.clientY)
    for (let i = elements.length - 1; i >= 0; i--) {
      const el = elements[i]
      if (el.isDeleted) continue
      if (!hitTestElement(el, p, 8 / zoom)) continue
      if (el.type === 'text') {
        setEditing({ id: el.id, field: 'text' })
        setEditValue(el.text)
        return
      }
      if (el.type === 'class') {
        const L = classLayout(el.attributes, el.methods, el.stereotype)
        const relY = p.y - el.y
        const field: EditField =
          relY < L.titleH ? 'title' : relY < L.titleH + L.attrsH ? 'attributes' : 'methods'
        setEditing({ id: el.id, field })
        setEditValue(el[field])
        return
      }
    }
    setEditing({ id: '', field: 'text', isNew: true, x: p.x, y: p.y })
    setEditValue('')
  }

  const editingRef = useRef(editing)
  editingRef.current = editing

  const commitEdit = () => {
    const ed = editingRef.current
    if (!ed) return
    editingRef.current = null
    setEditing(null)
    if (ed.isNew) {
      const value = editValue
      const x = ed.x ?? 0
      const y = ed.y ?? 0
      if (!value.trim()) return
      const box = measureTextBox(value, 20)
      const t = createText(x, y, value, { strokeColor: currentItemStyle.strokeColor })
      const el = { ...t, width: box.width, height: box.height }
      pushHistory()
      setElements([...useSceneStore.getState().elements, el])
      setAppState({ selectedElementIds: { [el.id]: true } })
      return
    }
    const el = elements.find((e2) => e2.id === ed.id)
    if (!el) return
    pushHistory()
    if (el.type === 'text') {
      const box = measureTextBox(editValue, el.fontSize ?? 20)
      updateElement(el.id, {
        text: editValue,
        width: box.width,
        height: box.height,
        version: el.version + 1,
      })
    } else if (el.type === 'class') {
      const attrs = ed.field === 'attributes' ? editValue : el.attributes
      const meths = ed.field === 'methods' ? editValue : el.methods
      const title = ed.field === 'title' ? editValue : el.title
      const L = classLayout(attrs, meths, el.stereotype)
      updateElement(el.id, {
        title,
        attributes: attrs,
        methods: meths,
        height: Math.max(L.contentH, el.height),
        version: el.version + 1,
      })
    }
  }

  const editingEl = editing ? elements.find((el) => el.id === editing.id) : null
  let overlay: JSX.Element | null = null
  if (editing?.isNew) {
    const fs = 20
    const box = measureTextBox(editValue || ' ', fs)
    const vx = (editing.x ?? 0) * zoom + scrollX
    const vy = (editing.y ?? 0) * zoom + scrollY
    const color = themedStroke(currentItemStyle.strokeColor ?? '#1e1e1e', theme)
    overlay = (
      <textarea
        autoFocus
        spellCheck={false}
        value={editValue}
        onChange={(e2) => setEditValue(e2.target.value)}
        onBlur={commitEdit}
        onKeyDown={(e2) => {
          if (e2.key === 'Escape') setEditing(null)
        }}
        style={{
          position: 'absolute',
          left: vx,
          top: vy,
          width: Math.max(30, box.width * zoom + 8),
          height: Math.max(fs * 1.25, box.height) * zoom,
          font: `${fs * zoom}px ${fontStack('Comic Sans MS')}`,
          lineHeight: 1.25,
          color,
          caretColor: color,
          background: 'transparent',
          border: 'none',
          outline: 'none',
          resize: 'none',
          overflow: 'hidden',
          padding: 0,
          margin: 0,
          whiteSpace: 'pre',
          zIndex: 20,
        }}
      />
    )
  } else if (editing && editingEl) {
    const vx = editingEl.x * zoom + scrollX
    const vy = editingEl.y * zoom + scrollY
    if (editingEl.type === 'text') {
      const fs = editingEl.fontSize ?? 20
      const box = measureTextBox(editValue || ' ', fs)
      const color = themedStroke(editingEl.strokeColor, theme)
      overlay = (
        <textarea
          autoFocus
          spellCheck={false}
          value={editValue}
          onChange={(e2) => setEditValue(e2.target.value)}
          onBlur={commitEdit}
          onKeyDown={(e2) => {
            if (e2.key === 'Escape') setEditing(null)
          }}
          style={{
            position: 'absolute',
            left: vx,
            top: vy,
            width: Math.max(30, Math.max(box.width, editingEl.width || 0) * zoom + 8),
            height: Math.max(fs * 1.25, box.height) * zoom,
            font: `${fs * zoom}px ${fontStack(editingEl.fontFamily)}`,
            lineHeight: 1.25,
            textAlign: editingEl.textAlign ?? 'left',
            color,
            caretColor: color,
            background: 'transparent',
            border: 'none',
            outline: 'none',
            resize: 'none',
            overflow: 'hidden',
            padding: 0,
            margin: 0,
            whiteSpace: 'pre',
            zIndex: 20,
          }}
        />
      )
    } else if (editingEl.type === 'class') {
      const L = classLayout(editingEl.attributes, editingEl.methods, editingEl.stereotype)
      const top =
        editing.field === 'title'
          ? vy + 2 * zoom
          : editing.field === 'attributes'
            ? vy + (L.titleH + 4) * zoom
            : vy + (L.titleH + L.attrsH + 4) * zoom
      const height =
        (editing.field === 'title'
          ? L.titleH - 4
          : editing.field === 'attributes'
            ? L.attrsH - 8
            : L.methH - 8) * zoom
      overlay = (
        <textarea
          autoFocus
          value={editValue}
          onChange={(e2) => setEditValue(e2.target.value)}
          onBlur={commitEdit}
          onKeyDown={(e2) => {
            if (e2.key === 'Escape') setEditing(null)
          }}
          style={{
            position: 'absolute',
            left: vx + 4,
            top,
            width: Math.max(120, editingEl.width * zoom) - 8,
            height: Math.max(20, height),
            font:
              editing.field === 'title'
                ? `bold ${15 * zoom}px Arial, sans-serif`
                : `${13 * zoom}px Arial, sans-serif`,
            textAlign: editing.field === 'title' ? 'center' : 'left',
            color: themedStroke(editingEl.strokeColor, theme),
            border: '1px dashed #6965db',
            background:
              !editingEl.backgroundColor || editingEl.backgroundColor === 'transparent'
                ? theme === 'dark'
                  ? '#1e1e1e'
                  : '#ffffff'
                : themedFill(editingEl.backgroundColor, theme),
            resize: 'none',
            zIndex: 20,
            outline: 'none',
          }}
        />
      )
    }
  }

  const cursorForHandle = (h: string | null): string =>
    h === 'n' || h === 's'
      ? 'ns-resize'
      : h === 'e' || h === 'w'
        ? 'ew-resize'
        : h === 'ne' || h === 'sw'
          ? 'nesw-resize'
          : h === 'nw' || h === 'se'
            ? 'nwse-resize'
            : 'default'

  const cursor = isPanning
    ? 'grabbing'
    : viewOnly
      ? 'grab'
      : isResizing
        ? cursorForHandle(resizeHandle)
        : hoverHandle
          ? cursorForHandle(hoverHandle)
          : activeTool === 'hand'
            ? 'grab'
            : activeTool === 'select'
              ? 'default'
              : 'crosshair'

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: 'calc(100% - 10px)',
        marginTop: 10,
        position: 'relative',
        overflow: 'hidden',
      }}
      onDragOver={(e) => {
        if (viewOnly) return
        if (Array.from(e.dataTransfer.items).some((i) => i.kind === 'file')) {
          e.preventDefault()
        }
      }}
      onDrop={(e) => {
        if (viewOnly) return
        const file = Array.from(e.dataTransfer.files).find((f) => f.type.startsWith('image/'))
        if (file) {
          e.preventDefault()
          insertImageFile(file)
        }
      }}
    >
      <canvas
        ref={canvasRef}
        style={{ display: 'block', width: '100%', height: '100%', touchAction: 'none', cursor }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
        onContextMenu={(e) => e.preventDefault()}
        onDoubleClick={onDoubleClick}
      />
      {overlay}
    </div>
  )
}
