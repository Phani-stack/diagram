import { useEffect, useMemo, useRef, useState } from 'react'
import { Cpu, Search, X } from 'lucide-react'
import { ENGINEERING_BLOCKS, ENGINEERING_CATEGORIES } from '../lib/engineeringBlocks'
import { buildEngineeringBlock } from '../lib/engineeringBlockElements'
import { useAppStore } from '../store/useAppStore'
import { useSceneStore } from '../store/useSceneStore'

function insertBlock(block: (typeof ENGINEERING_BLOCKS)[number]) {
  const app = useAppStore.getState()
  const canvas = document.querySelector('canvas')
  const rect = canvas?.getBoundingClientRect()
  const width = rect?.width ?? window.innerWidth
  const height = rect?.height ?? window.innerHeight
  const centerX = (width / 2 - app.scrollX) / app.zoom
  const centerY = (height / 2 - app.scrollY) / app.zoom
  const elements = buildEngineeringBlock(block, centerX, centerY)

  const scene = useSceneStore.getState()
  scene.pushHistory()
  scene.setElements([...useSceneStore.getState().elements, ...elements])
  const selectedElementIds: Record<string, true> = {}
  elements.forEach((element) => {
    selectedElementIds[element.id] = true
  })
  app.setAppState({ activeTool: 'select', selectedElementIds })
}

export default function EngineeringBlockPalette({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState(ENGINEERING_CATEGORIES[0])
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    setQuery('')
    setCategory(ENGINEERING_CATEGORIES[0])
    const timer = setTimeout(() => inputRef.current?.focus(), 0)
    return () => clearTimeout(timer)
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    return ENGINEERING_BLOCKS.filter((block) =>
      normalized
        ? `${block.name} ${block.category} ${block.symbol}`.toLowerCase().includes(normalized)
        : block.category === category
    )
  }, [category, query])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/35 p-3"
      onClick={onClose}
    >
      <section
        aria-label="Hardware and electronics block library"
        className="flex max-h-[86vh] w-[min(1000px,96vw)] flex-col overflow-hidden rounded-2xl bg-white shadow-[0_24px_70px_rgba(0,0,0,0.28)] dark:bg-[#1e1e1e]"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-gray-100 px-4 dark:border-[#333]">
          <Cpu size={19} className="text-[#6965db]" />
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-[#1b1b1f] dark:text-[#e5e5e5]">
              Hardware &amp; electronics blocks
            </h2>
            <p className="text-[11px] text-gray-500">Insert a grouped, connectable block on the canvas</p>
          </div>
          <div className="flex h-9 w-[min(320px,45vw)] items-center gap-2 rounded-lg border border-gray-200 px-2 dark:border-[#444]">
            <Search size={15} className="shrink-0 text-gray-400" />
            <input
              ref={inputRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search gates, buses, filters…"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none dark:text-[#e5e5e5]"
            />
          </div>
          <button
            onClick={onClose}
            aria-label="Close block library"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-[#333]"
          >
            <X size={17} />
          </button>
        </header>

        <div className="flex min-h-0 flex-1">
          <nav className="w-56 shrink-0 overflow-y-auto border-r border-gray-100 p-2 dark:border-[#333] max-sm:w-36">
            {ENGINEERING_CATEGORIES.map((item) => {
              const count = ENGINEERING_BLOCKS.filter((block) => block.category === item).length
              return (
                <button
                  key={item}
                  onClick={() => {
                    setCategory(item)
                    setQuery('')
                  }}
                  className={`mb-1 flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs ${
                    category === item && !query
                      ? 'bg-[#eeedff] font-semibold text-[#4a47b1] dark:bg-[#353553] dark:text-[#d4d2ff]'
                      : 'text-[#343a40] hover:bg-gray-100 dark:text-[#ddd] dark:hover:bg-[#2b2b2b]'
                  }`}
                >
                  <span>{item}</span>
                  <span className="text-[10px] opacity-60">{count}</span>
                </button>
              )
            })}
          </nav>

          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {query && (
              <div className="mb-3 text-xs text-gray-500">
                {filtered.length} matching blocks across all categories
              </div>
            )}
            {filtered.length === 0 ? (
              <div className="py-12 text-center text-sm text-gray-400">No blocks match “{query}”.</div>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {filtered.map((block) => (
                  <button
                    key={`${block.category}-${block.name}`}
                    onClick={() => {
                      insertBlock(block)
                      onClose()
                    }}
                    className="group min-h-24 rounded-xl border border-gray-200 p-3 text-left transition hover:border-[#6965db] hover:bg-[#f8f7ff] dark:border-[#3a3a3a] dark:hover:border-[#6965db] dark:hover:bg-[#29283a]"
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span
                        className="rounded-md px-2 py-1 font-mono text-[11px] font-bold text-[#212529]"
                        style={{ backgroundColor: block.color }}
                      >
                        {block.symbol}
                      </span>
                      <span className="text-[9px] text-gray-400">{block.category}</span>
                    </div>
                    <div className="text-xs font-medium text-[#343a40] dark:text-[#e5e5e5]">
                      {block.name}
                    </div>
                    <div className="mt-1 truncate text-[10px] text-gray-500">
                      {block.inputs.length ? block.inputs.join(', ') : '—'} →{' '}
                      {block.outputs.length ? block.outputs.join(', ') : '—'}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}
