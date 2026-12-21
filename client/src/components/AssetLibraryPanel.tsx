import { useMemo, useRef, useState } from 'react'
import { Boxes, Image as ImageIcon, Loader2, Search, X } from 'lucide-react'
import { createElement, createText, measureTextBox } from '../core/elements'
import type { ExcalidrawDataElement } from '../core/types'
import { useAppStore } from '../store/useAppStore'
import { useSceneStore } from '../store/useSceneStore'
import { COMPONENTS, componentIcon, type ComponentDef } from '../lib/components'
import { buildGlyph } from '../lib/glyphs'
import { ENGINEERING_BLOCKS, type EngineeringBlockDef } from '../lib/engineeringBlocks'
import { buildEngineeringBlock } from '../lib/engineeringBlockElements'
import { insertImageFile } from '../lib/insertImage'
import { LIBRARY_IMAGES, type LibraryImage } from '../lib/libraryImages'
import { placeElementsWithoutOverlap, type SceneViewport } from '../lib/placement'

export const ASSET_LIBRARY_WIDTH = 380

type DiagramEntry =
  | { kind: 'software'; name: string; category: string; searchText: string; value: ComponentDef }
  | { kind: 'hardware'; name: string; category: string; searchText: string; value: EngineeringBlockDef }

const DIAGRAMS: DiagramEntry[] = [
  ...COMPONENTS.map((value) => ({
    kind: 'software' as const,
    name: value.name,
    category: value.category,
    searchText: `${value.name} ${value.category}`,
    value,
  })),
  ...ENGINEERING_BLOCKS.map((value) => ({
    kind: 'hardware' as const,
    name: value.name,
    category: value.category,
    searchText: [
      value.name,
      value.category,
      value.symbol,
      ...value.inputs,
      ...value.outputs,
    ].join(' '),
    value,
  })),
]

function sceneViewport(isMobile: boolean, aiOpen: boolean, aiWidth: number): SceneViewport {
  const app = useAppStore.getState()
  const canvas = document.querySelector('canvas')
  const rect = canvas?.getBoundingClientRect()
  const width = rect?.width ?? window.innerWidth
  const height = rect?.height ?? window.innerHeight
  const visibleWidth = Math.max(
    1,
    width - (isMobile ? 0 : ASSET_LIBRARY_WIDTH + (aiOpen ? aiWidth : 0))
  )
  return {
    x: -app.scrollX / app.zoom,
    y: -app.scrollY / app.zoom,
    width: visibleWidth / app.zoom,
    height: height / app.zoom,
  }
}

function insertSoftwareDiagram(component: ComponentDef, viewport: SceneViewport) {
  const centerX = viewport.x + viewport.width / 2
  const centerY = viewport.y + viewport.height / 2
  const nameBox = measureTextBox(component.name, 14)
  const width = Math.max(180, nameBox.width + 32)
  const height = 132
  const x = centerX - width / 2
  const y = centerY - height / 2
  const card = createElement('rectangle', x, y, width, height, {
    backgroundColor: '#ffffff',
    strokeColor: '#d0d0d0',
    strokeWidth: 1,
    fillStyle: 'solid',
    roughness: 0,
  })
  const glyph = buildGlyph(component.category, x, y + 8, width, 92, component.color)
  const nameElement = {
    ...createText(x + (width - nameBox.width) / 2, y + 104, component.name, {
      strokeColor: '#1e1e1e',
      fontSize: 14,
    }),
    width: nameBox.width,
    height: nameBox.height,
  }
  selectInsertedElements([card, ...glyph, nameElement], viewport)
}

function insertHardwareDiagram(block: EngineeringBlockDef, viewport: SceneViewport) {
  const x = viewport.x + viewport.width / 2
  const y = viewport.y + viewport.height / 2
  selectInsertedElements(buildEngineeringBlock(block, x, y), viewport)
}

function selectInsertedElements(elements: ExcalidrawDataElement[], viewport: SceneViewport) {
  const scene = useSceneStore.getState()
  const center = { x: viewport.x + viewport.width / 2, y: viewport.y + viewport.height / 2 }
  const placed = placeElementsWithoutOverlap(elements, scene.elements, center, viewport)
  scene.pushHistory()
  scene.setElements([...useSceneStore.getState().elements, ...placed])
  useAppStore.getState().setAppState({ activeTool: 'select', selectedElementIds: {} })
}

async function insertOnlineImage(image: LibraryImage, viewport: SceneViewport) {
  const response = await fetch(image.url, { mode: 'cors' })
  if (!response.ok) throw new Error(`Image download failed (${response.status})`)
  const blob = await response.blob()
  if (!blob.type.startsWith('image/')) throw new Error('The image service returned a non-image file')
  await insertImageFile(new File([blob], `${image.name}.png`, { type: blob.type }), {
    avoidOverlap: true,
    viewport,
  })
}

export default function AssetLibraryPanel({
  open,
  onClose,
  isMobile,
  aiOpen,
  aiWidth,
}: {
  open: boolean
  onClose: () => void
  isMobile: boolean
  aiOpen: boolean
  aiWidth: number
}) {
  const [tab, setTab] = useState<'images' | 'diagrams'>('diagrams')
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const [loadingImage, setLoadingImage] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const normalizedQuery = query.trim().toLowerCase()

  const filteredImages = useMemo(
    () =>
      LIBRARY_IMAGES.filter((image) =>
        `${image.name} ${image.category} ${image.tags.join(' ')}`
          .toLowerCase()
          .includes(normalizedQuery)
      ),
    [normalizedQuery]
  )
  const filteredDiagrams = useMemo(
    () => DIAGRAMS.filter((diagram) => diagram.searchText.toLowerCase().includes(normalizedQuery)),
    [normalizedQuery]
  )

  if (!open) return null

  const onInsertImage = async (image: LibraryImage) => {
    setError('')
    setLoadingImage(image.name)
    try {
      await insertOnlineImage(image, sceneViewport(isMobile, aiOpen, aiWidth))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The image could not be inserted.')
    } finally {
      setLoadingImage(null)
    }
  }

  return (
    <aside
      aria-label="Image and diagram library"
      className={`absolute top-0 z-30 flex h-full flex-col border-l border-gray-200 bg-white shadow-[-8px_0_24px_rgba(0,0,0,0.06)] transition-transform duration-200 dark:border-[#333] dark:bg-[#1e1e1e] ${
        open ? 'translate-x-0' : 'translate-x-full'
      }`}
      style={{
        width: isMobile ? '100%' : ASSET_LIBRARY_WIDTH,
        right: isMobile ? 0 : aiOpen ? aiWidth : 0,
      }}
    >
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-gray-100 px-3 dark:border-[#333]">
        <div className="flex items-center gap-2">
          <Boxes size={16} className="text-[#6965db]" />
          <h2 className="text-sm font-semibold text-[#1b1b1f] dark:text-[#e5e5e5]">
            Library
          </h2>
        </div>
        <button
          onClick={onClose}
          title="Close library"
          aria-label="Close library"
          className="flex h-7 w-7 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-[#333]"
        >
          <X size={16} />
        </button>
      </header>

      <div className="grid shrink-0 grid-cols-2 gap-1 border-b border-gray-100 p-2 dark:border-[#333]">
        <button
          onClick={() => {
            setTab('images')
            setQuery('')
            setError('')
          }}
          className={`flex h-9 items-center justify-center gap-2 rounded-lg text-sm ${
            tab === 'images'
              ? 'bg-[#eeedff] font-semibold text-[#4a47b1] dark:bg-[#353553] dark:text-[#d4d2ff]'
              : 'text-gray-500 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-[#2b2b2b]'
          }`}
        >
          <ImageIcon size={15} />
          Images
        </button>
        <button
          onClick={() => {
            setTab('diagrams')
            setQuery('')
            setError('')
          }}
          className={`flex h-9 items-center justify-center gap-2 rounded-lg text-sm ${
            tab === 'diagrams'
              ? 'bg-[#eeedff] font-semibold text-[#4a47b1] dark:bg-[#353553] dark:text-[#d4d2ff]'
              : 'text-gray-500 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-[#2b2b2b]'
          }`}
        >
          <Boxes size={15} />
          Diagrams
        </button>
      </div>

      <div className="shrink-0 p-3 pb-2">
        <label className="flex h-10 items-center gap-2 rounded-lg border border-gray-200 px-2.5 dark:border-[#444]">
          <Search size={15} className="shrink-0 text-gray-400" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setError('')
            }}
            placeholder={tab === 'images' ? 'Search images…' : 'Search diagrams…'}
            aria-label={`Search ${tab}`}
            className="min-w-0 flex-1 bg-transparent text-sm outline-none dark:text-[#e5e5e5]"
          />
          {query && (
            <button
              onClick={() => {
                setQuery('')
                inputRef.current?.focus()
              }}
              title="Clear search"
              aria-label="Clear search"
              className="text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
            >
              <X size={14} />
            </button>
          )}
        </label>
      </div>

      {error && (
        <p role="alert" className="mx-3 mb-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </p>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        {tab === 'images' ? (
          filteredImages.length === 0 ? (
            <p className="py-8 text-center text-sm text-gray-400">No images match “{query}”.</p>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {filteredImages.map((image) => (
                <button
                  key={image.name}
                  onClick={() => void onInsertImage(image)}
                  disabled={loadingImage !== null}
                  className="overflow-hidden rounded-xl border border-gray-200 text-left transition hover:border-[#6965db] hover:shadow-sm disabled:opacity-60 dark:border-[#3a3a3a]"
                >
                  <img
                    src={image.url}
                    alt={image.name}
                    loading="lazy"
                    className="h-24 w-full bg-gray-100 object-cover dark:bg-[#2a2a2a]"
                  />
                  <span className="block truncate px-2 pt-2 text-xs font-medium text-[#1b1b1f] dark:text-[#e5e5e5]">
                    {loadingImage === image.name ? (
                      <span className="flex items-center gap-1">
                        <Loader2 size={12} className="animate-spin" />
                        Loading…
                      </span>
                    ) : (
                      image.name
                    )}
                  </span>
                  <span className="block px-2 pb-2 pt-0.5 text-[10px] text-gray-500">
                    {image.category} · PNG
                  </span>
                </button>
              ))}
            </div>
          )
        ) : filteredDiagrams.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-400">No diagrams match “{query}”.</p>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {filteredDiagrams.map((diagram) => (
              <button
                key={`${diagram.kind}-${diagram.name}-${diagram.category}`}
                onClick={() => {
                  const viewport = sceneViewport(isMobile, aiOpen, aiWidth)
                  if (diagram.kind === 'software') insertSoftwareDiagram(diagram.value, viewport)
                  else insertHardwareDiagram(diagram.value, viewport)
                }}
                className="group min-h-24 rounded-xl border border-gray-200 p-2.5 text-left transition hover:border-[#6965db] hover:bg-[#f8f7ff] dark:border-[#3a3a3a] dark:hover:border-[#6965db] dark:hover:bg-[#29283a]"
              >
                <div className="mb-2 flex h-9 items-center justify-center rounded-lg bg-gray-50 text-lg dark:bg-[#262626]">
                  {diagram.kind === 'software' ? (
                    componentIcon(diagram.name)
                  ) : (
                    <span
                      className="rounded px-2 py-0.5 font-mono text-[10px] font-bold text-[#212529]"
                      style={{ backgroundColor: diagram.value.color }}
                    >
                      {diagram.value.symbol}
                    </span>
                  )}
                </div>
                <span className="block truncate text-xs font-medium text-[#343a40] dark:text-[#e5e5e5]">
                  {diagram.name}
                </span>
                <span className="mt-1 block truncate text-[10px] text-gray-500">
                  {diagram.category}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </aside>
  )
}
