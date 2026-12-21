import { useEffect, useRef, useState } from 'react'
import {
  Hand,
  MousePointer2,
  Square,
  Diamond,
  Circle,
  ArrowUpRight,
  Slash,
  Pencil,
  Spline,
  Type,
  Eraser,
  Box,
  ChevronDown,
  Lock,
  Unlock,
  Maximize,
  GripVertical,
  ImagePlus,
  Boxes,
} from 'lucide-react'
import { useAppStore } from '../store/useAppStore'
import { fitToContent } from '../lib/viewport'
import { insertImageFile } from '../lib/insertImage'
import type { ArrowHeadType } from '../core/types'

const tools = [
  { key: 'hand', label: 'Hand — H', Icon: Hand },
  { key: 'select', label: 'Selection — V / 1', Icon: MousePointer2 },
  { key: 'rectangle', label: 'Rectangle — R / 2', Icon: Square },
  { key: 'diamond', label: 'Diamond — D / 3', Icon: Diamond },
  { key: 'ellipse', label: 'Ellipse — O / 4', Icon: Circle },
  { key: 'arrow', label: 'Arrow — A / 5', Icon: ArrowUpRight },
  { key: 'line', label: 'Line — L / 6', Icon: Slash },
  { key: 'freedraw', label: 'Draw — P / 7', Icon: Pencil },
  { key: 'curve', label: 'Curve — smooth freehand path', Icon: Spline },
  { key: 'text', label: 'Text — T / 8', Icon: Type },
  { key: 'eraser', label: 'Eraser — E / 0', Icon: Eraser },
]

const UML_NODES = [
  { key: 'class', label: 'Class' },
  { key: 'abstract', label: 'Abstract class' },
  { key: 'interface', label: 'Interface' },
  { key: 'enum', label: 'Enum' },
  { key: 'package', label: 'Package' },
  { key: 'note', label: 'Note' },
]

const UML_RELATIONS: {
  key: string
  label: string
  tool: 'arrow' | 'line'
  head: 'none' | ArrowHeadType
  dashed: boolean
}[] = [
  { key: 'assoc', label: 'Association', tool: 'line', head: 'none', dashed: false },
  { key: 'assoc-dir', label: 'Directed association', tool: 'arrow', head: 'none', dashed: false },
  { key: 'inherit', label: 'Inheritance', tool: 'arrow', head: 'hollow-triangle', dashed: false },
  { key: 'realize', label: 'Realization', tool: 'arrow', head: 'hollow-triangle', dashed: true },
  { key: 'depend', label: 'Dependency', tool: 'arrow', head: 'none', dashed: true },
  { key: 'aggregate', label: 'Aggregation', tool: 'arrow', head: 'hollow-diamond', dashed: false },
  { key: 'compose', label: 'Composition', tool: 'arrow', head: 'solid-diamond', dashed: false },
]

export default function Toolbar({
  aiOpen = false,
  aiWidth = 0,
  libraryOpen = false,
  libraryWidth = 380,
  isMobile = false,
  onOpenLibrary,
}: {
  aiOpen?: boolean
  aiWidth?: number
  libraryOpen?: boolean
  libraryWidth?: number
  isMobile?: boolean
  onOpenLibrary: () => void
}) {
  const activeTool = useAppStore((s) => s.activeTool)
  const toolLocked = useAppStore((s) => s.toolLocked)
  const setAppState = useAppStore((s) => s.setAppState)
  const [umlOpen, setUmlOpen] = useState(false)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(() => {
    try {
      const raw = localStorage.getItem('excalidraw-toolbar-pos')
      if (raw) {
        const p = JSON.parse(raw)
        if (typeof p?.x === 'number' && typeof p?.y === 'number') return p
      }
    } catch {
      /* ignore */
    }
    return null
  })
  const dragRef = useRef<{ dx: number; dy: number } | null>(null)
  const posRef = useRef(pos)
  posRef.current = pos
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!dragRef.current) return
      const x = Math.max(4, Math.min(window.innerWidth - 60, e.clientX - dragRef.current.dx))
      const y = Math.max(4, Math.min(window.innerHeight - 60, e.clientY - dragRef.current.dy))
      setPos({ x, y })
    }
    const onUp = () => {
      if (!dragRef.current) return
      dragRef.current = null
      if (posRef.current) {
        try {
          localStorage.setItem('excalidraw-toolbar-pos', JSON.stringify(posRef.current))
        } catch {
          /* ignore */
        }
      }
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
  }, [])

  const pickNode = (key: string) => {
    setAppState({ activeTool: key })
    setUmlOpen(false)
  }

  const pickRelation = (r: (typeof UML_RELATIONS)[number]) => {
    setAppState({
      activeTool: r.tool,
      currentArrowHead: r.head,
      currentItemStyle: {
        ...useAppStore.getState().currentItemStyle,
        strokeStyle: r.dashed ? 'dashed' : 'solid',
      },
    })
    setUmlOpen(false)
  }

  const umlActive =
    ['class', 'abstract', 'interface', 'enum', 'package', 'note'].includes(activeTool)

  return (
    <div
      style={
        pos
          ? { left: pos.x, top: pos.y, position: 'fixed' }
          : {
              left: isMobile
                ? '50%'
                : `calc(50% - ${(aiOpen ? aiWidth : 0) / 2 + (libraryOpen ? libraryWidth : 0) / 2}px)`,
            }
      }
      className={`absolute z-10 flex items-center gap-1 p-1 bg-white dark:bg-[#1e1e1e] rounded-xl shadow-[0_0_0_1px_rgba(0,0,0,0.04),0_4px_16px_rgba(0,0,0,0.12)] ${
        pos ? '' : '-translate-x-1/2 transition-[left] duration-200'
      } ${pos ? '' : isMobile ? 'top-16 flex-wrap justify-center max-w-[calc(100vw-1rem)]' : 'top-4'}`}
    >
      <button
        title="Drag toolbar"
        onPointerDown={(e) => {
          const el = e.currentTarget.parentElement as HTMLElement
          const rect = el.getBoundingClientRect()
          dragRef.current = { dx: e.clientX - rect.left, dy: e.clientY - rect.top }
          setPos({ x: rect.left, y: rect.top })
          ;(e.target as Element).setPointerCapture?.(e.pointerId)
        }}
        className="w-6 h-10 flex items-center justify-center rounded-lg text-gray-400 hover:bg-[#f1f0ff] dark:hover:bg-[#2a2a2a] cursor-grab active:cursor-grabbing touch-none"
      >
        <GripVertical size={14} />
      </button>
      {tools.map(({ key, label, Icon }) => (
        <button
          key={key}
          title={label}
          onClick={() => setAppState({ activeTool: key })}
          className={`w-10 h-10 flex items-center justify-center rounded-lg transition-colors ${
            activeTool === key
              ? 'bg-[#e0dfff] text-[#4a47b1] dark:bg-[#3a3a5c] dark:text-[#c9c7ff]'
              : 'text-[#1b1b1f] hover:bg-[#f1f0ff] dark:text-[#e5e5e5] dark:hover:bg-[#2a2a2a]'
          }`}
        >
          <Icon size={18} strokeWidth={1.8} />
        </button>
      ))}

      <button
        title="Insert image"
        onClick={() => fileInputRef.current?.click()}
        className="w-10 h-10 flex items-center justify-center rounded-lg text-[#1b1b1f] hover:bg-[#f1f0ff] dark:text-[#e5e5e5] dark:hover:bg-[#2a2a2a] transition-colors"
      >
        <ImagePlus size={18} strokeWidth={1.8} />
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) insertImageFile(file)
          e.target.value = ''
        }}
      />
      <button
        title="Open image and diagram library"
        aria-label="Open image and diagram library"
        onClick={onOpenLibrary}
        className="w-10 h-10 flex items-center justify-center rounded-lg text-[#1b1b1f] hover:bg-[#f1f0ff] dark:text-[#e5e5e5] dark:hover:bg-[#2a2a2a] transition-colors"
      >
        <Boxes size={18} strokeWidth={1.8} />
      </button>

      <div className="w-px h-6 bg-gray-200 dark:bg-[#333] mx-1" />

      <div className="relative">
        <button
          title="UML elements"
          onClick={() => setUmlOpen((v) => !v)}
          className={`h-10 px-2 flex items-center gap-1 rounded-lg transition-colors ${
            umlActive || umlOpen
              ? 'bg-[#e0dfff] text-[#4a47b1] dark:bg-[#3a3a5c] dark:text-[#c9c7ff]'
              : 'text-[#1b1b1f] hover:bg-[#f1f0ff] dark:text-[#e5e5e5] dark:hover:bg-[#2a2a2a]'
          }`}
        >
          <Box size={18} strokeWidth={1.8} />
          <ChevronDown size={12} strokeWidth={2} />
        </button>
        {umlOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setUmlOpen(false)} />
            <div className="absolute top-full mt-1 left-0 z-50 w-56 py-1 bg-white dark:bg-[#1e1e1e] rounded-xl shadow-[0_0_0_1px_rgba(0,0,0,0.04),0_8px_24px_rgba(0,0,0,0.16)]">
              <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-gray-400">
                Nodes
              </div>
              {UML_NODES.map((n) => (
                <button
                  key={n.key}
                  onClick={() => pickNode(n.key)}
                  className={`w-full text-left px-3 py-1.5 text-sm hover:bg-[#f1f0ff] dark:hover:bg-[#2a2a2a] ${
                    activeTool === n.key
                      ? 'text-[#4a47b1] dark:text-[#c9c7ff] font-medium'
                      : 'text-[#1b1b1f] dark:text-[#e5e5e5]'
                  }`}
                >
                  {n.label}
                </button>
              ))}
              <div className="px-3 py-1 mt-1 text-[10px] font-semibold uppercase tracking-wide text-gray-400 border-t border-gray-100 dark:border-[#333]">
                Relations
              </div>
              {UML_RELATIONS.map((r) => (
                <button
                  key={r.key}
                  onClick={() => pickRelation(r)}
                  className="w-full text-left px-3 py-1.5 text-sm text-[#1b1b1f] dark:text-[#e5e5e5] hover:bg-[#f1f0ff] dark:hover:bg-[#2a2a2a]"
                >
                  {r.label}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="w-px h-6 bg-gray-200 dark:bg-[#333] mx-1" />
      <button
        title={
          toolLocked
            ? 'Tool stays active after drawing — click to unlock'
            : 'Keep selected tool active after drawing (lock)'
        }
        onClick={() => setAppState({ toolLocked: !toolLocked })}
        className={`w-10 h-10 flex items-center justify-center rounded-lg transition-colors ${
          toolLocked
            ? 'bg-[#e0dfff] text-[#4a47b1] dark:bg-[#3a3a5c] dark:text-[#c9c7ff]'
            : 'text-[#1b1b1f] hover:bg-[#f1f0ff] dark:text-[#e5e5e5] dark:hover:bg-[#2a2a2a]'
        }`}
      >
        {toolLocked ? <Lock size={18} strokeWidth={1.8} /> : <Unlock size={18} strokeWidth={1.8} />}
      </button>
      <button
        title="Fit view to diagrams"
        onClick={() => fitToContent()}
        className="w-10 h-10 flex items-center justify-center rounded-lg text-[#1b1b1f] hover:bg-[#f1f0ff] dark:text-[#e5e5e5] dark:hover:bg-[#2a2a2a] transition-colors"
      >
        <Maximize size={18} strokeWidth={1.8} />
      </button>
    </div>
  )
}
