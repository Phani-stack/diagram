import { useEffect, useRef, useState } from 'react'
import { Search, X } from 'lucide-react'
import { COMPONENTS, COMPONENT_CATEGORIES, componentIcon, type ComponentDef } from '../lib/components'
import { createElement, createText, measureTextBox } from '../core/elements'
import { generateId } from '../core/types'
import { useSceneStore } from '../store/useSceneStore'
import { useAppStore } from '../store/useAppStore'

function insertComponent(comp: ComponentDef) {
  const app = useAppStore.getState()
  const canvasEl = document.querySelector('canvas')
  const rect = canvasEl?.getBoundingClientRect()
  const viewW = rect?.width ?? window.innerWidth
  const viewH = rect?.height ?? window.innerHeight
  const centerX = (viewW / 2 - app.scrollX) / app.zoom
  const centerY = (viewH / 2 - app.scrollY) / app.zoom

  const nameBox = measureTextBox(comp.name, 14)
  const width = Math.max(180, nameBox.width + 32)
  const height = 92
  const x = centerX - width / 2
  const y = centerY - height / 2
  const groupId = generateId()

  const rectEl = {
    ...createElement('rectangle', x, y, width, height, {
      backgroundColor: comp.color,
      strokeColor: '#1e1e1e',
      strokeWidth: 2,
      fillStyle: 'solid',
      roughness: 1,
    }),
    groupIds: [groupId],
  }
  const icon = componentIcon(comp.name)
  const iconBox = measureTextBox(icon, 28)
  const iconEl = {
    ...createText(x + (width - iconBox.width) / 2, y + 12, icon, {
      strokeColor: '#1e1e1e',
      fontSize: 28,
    }),
    width: iconBox.width,
    height: iconBox.height,
    groupIds: [groupId],
  }
  const nameEl = {
    ...createText(x + (width - nameBox.width) / 2, y + 56, comp.name, {
      strokeColor: '#1e1e1e',
      fontSize: 14,
    }),
    width: nameBox.width,
    height: nameBox.height,
    groupIds: [groupId],
  }

  const { pushHistory, setElements } = useSceneStore.getState()
  pushHistory()
  setElements([...useSceneStore.getState().elements, rectEl, iconEl, nameEl])
  useAppStore.getState().setAppState({
    selectedElementIds: { [rectEl.id]: true, [iconEl.id]: true, [nameEl.id]: true },
  })
}

export default function ComponentPalette({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    setQuery('')
    const t = setTimeout(() => inputRef.current?.focus(), 0)
    return () => clearTimeout(t)
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const q = query.trim().toLowerCase()
  const filtered = q ? COMPONENTS.filter((c) => c.name.toLowerCase().includes(q)) : COMPONENTS
  const grouped = COMPONENT_CATEGORIES.map((cat) => ({
    cat,
    items: filtered.filter((c) => c.category === cat),
  })).filter((g) => g.items.length > 0)

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center pt-[10vh] bg-black/30"
      onClick={onClose}
    >
      <div
        className="w-[min(560px,92vw)] max-h-[70vh] bg-white rounded-2xl shadow-[0_24px_70px_rgba(0,0,0,0.25)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-4 h-12 border-b border-gray-100 shrink-0">
          <Search size={16} className="text-gray-400" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search components…"
            className="flex-1 h-full text-sm outline-none bg-transparent"
          />
          <button
            onClick={onClose}
            title="Close"
            className="w-6 h-6 flex items-center justify-center rounded text-gray-400 hover:bg-gray-100"
          >
            <X size={14} />
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto p-2">
          {grouped.length === 0 && (
            <div className="text-center text-sm text-gray-400 py-8">
              No components match “{query}”.
            </div>
          )}
          {grouped.map((g) => (
            <div key={g.cat} className="mb-2">
              <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-gray-400">
                {g.cat}
              </div>
              <div className="grid grid-cols-2 gap-1">
                {g.items.map((c) => (
                  <button
                    key={c.name}
                    onClick={() => {
                      insertComponent(c)
                      onClose()
                    }}
                    className="flex items-center gap-2 px-2 py-1.5 rounded-lg text-left text-sm hover:bg-[#f1f0ff]"
                  >
                    <span className="text-base shrink-0">{componentIcon(c.name)}</span>
                    <span className="truncate">{c.name}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
