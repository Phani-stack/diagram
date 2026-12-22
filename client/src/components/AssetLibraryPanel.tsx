import { useEffect, useMemo, useRef, useState } from 'react'
import { Boxes, Image as ImageIcon, Loader2, Search, X } from 'lucide-react'
import { useAppStore } from '../store/useAppStore'
import { useSceneStore } from '../store/useSceneStore'
import { buildEngineeringBlock } from '../lib/engineeringBlockElements'
import { ENGINEERING_BLOCKS, type EngineeringBlockDef } from '../lib/engineeringBlocks'
import { insertImageFile } from '../lib/insertImage'
import {
  LIBRARY_IMAGES,
  matchesLibraryImage,
  type LibraryImage,
} from '../lib/libraryImages'
import { matchesLibraryText, searchKeywords } from '../lib/libraryImageSearch'
import { placeElementsWithoutOverlap, type SceneViewport } from '../lib/placement'
import { elementBox, renderStatic } from '../render/renderStatic'

export const ASSET_LIBRARY_WIDTH = 380

const DIAGRAMS = ENGINEERING_BLOCKS.map((block) => ({
  block,
  searchText: searchKeywords(
    [
      block.name,
      block.category,
      block.symbol,
      ...block.inputs,
      ...block.outputs,
    ].join(' ')
  ),
}))
const INITIAL_IMAGE_RESULTS = 48

function DiagramThumbnail({ block, theme }: { block: EngineeringBlockDef; theme: 'light' | 'dark' }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return

    const width = canvas.width
    const height = canvas.height
    const elements = buildEngineeringBlock(block, width / 2, height / 2)
    const bounds = elements.map(elementBox)
    const minX = Math.min(...bounds.map((box) => box.x))
    const minY = Math.min(...bounds.map((box) => box.y))
    const maxX = Math.max(...bounds.map((box) => box.x + box.width))
    const maxY = Math.max(...bounds.map((box) => box.y + box.height))
    const contentWidth = Math.max(1, maxX - minX)
    const contentHeight = Math.max(1, maxY - minY)
    const scale = Math.min((width - 12) / contentWidth, (height - 12) / contentHeight)
    const scrollX = (width - contentWidth * scale) / 2 - minX * scale
    const scrollY = (height - contentHeight * scale) / 2 - minY * scale

    renderStatic(
      context,
      elements,
      scrollX,
      scrollY,
      scale,
      false,
      width,
      height,
      new Set(),
      new Set(),
      theme === 'dark' ? '#262626' : '#f8f9fa',
      theme
    )
  }, [block, theme])

  return <canvas ref={canvasRef} width={160} height={92} className="block h-full w-full" />
}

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

async function insertPngAsset(image: LibraryImage, viewport: SceneViewport) {
  const response = await fetch(image.url, { mode: 'cors' })
  if (!response.ok) throw new Error(`PNG load failed (${response.status})`)
  const blob = await response.blob()
  if (blob.type !== 'image/png') throw new Error('The local asset is not a PNG image')
  await insertImageFile(new File([blob], image.name, { type: blob.type }), {
    avoidOverlap: true,
    viewport,
  })
}

function insertDiagram(block: EngineeringBlockDef, viewport: SceneViewport) {
  const center = { x: viewport.x + viewport.width / 2, y: viewport.y + viewport.height / 2 }
  const elements = buildEngineeringBlock(block, center.x, center.y)
  const scene = useSceneStore.getState()
  const placed = placeElementsWithoutOverlap(elements, scene.elements, center, viewport)
  scene.pushHistory()
  scene.setElements([...useSceneStore.getState().elements, ...placed])
  useAppStore.getState().setAppState({ activeTool: 'select', selectedElementIds: {} })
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
  const [visibleResultCount, setVisibleResultCount] = useState(INITIAL_IMAGE_RESULTS)
  const [error, setError] = useState('')
  const [loadingImage, setLoadingImage] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const theme = useAppStore((state) => state.theme)
  const filteredImages = useMemo(
    () => LIBRARY_IMAGES.filter((image) => matchesLibraryImage(image, query)),
    [query]
  )
  const filteredDiagrams = useMemo(
    () =>
      DIAGRAMS.filter((diagram) => matchesLibraryText(diagram.searchText, query)),
    [query]
  )
  const visibleImages = useMemo(
    () => filteredImages.slice(0, visibleResultCount),
    [filteredImages, visibleResultCount]
  )
  const visibleDiagrams = useMemo(
    () => filteredDiagrams.slice(0, visibleResultCount),
    [filteredDiagrams, visibleResultCount]
  )

  if (!open) return null

  const onInsertImage = async (image: LibraryImage) => {
    setError('')
    setLoadingImage(image.url)
    try {
      await insertPngAsset(image, sceneViewport(isMobile, aiOpen, aiWidth))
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
            setVisibleResultCount(INITIAL_IMAGE_RESULTS)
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
            setVisibleResultCount(INITIAL_IMAGE_RESULTS)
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
              setVisibleResultCount(INITIAL_IMAGE_RESULTS)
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
                setVisibleResultCount(INITIAL_IMAGE_RESULTS)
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
        {tab === 'images' && filteredImages.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-400">
            No images match “{query}”.
          </p>
        ) : tab === 'images' ? (
          <>
            <p className="mb-2 text-xs text-gray-400">
              Showing {visibleImages.length} of {filteredImages.length} images
            </p>
            <div className="grid grid-cols-2 gap-2">
              {visibleImages.map((image) => (
                <button
                  key={image.name}
                  onClick={() => void onInsertImage(image)}
                  aria-label={`Add ${image.name} to canvas`}
                  disabled={loadingImage !== null}
                  title={image.name}
                  className="relative overflow-hidden rounded-lg bg-gray-100 text-left transition hover:ring-2 hover:ring-[#6965db] disabled:opacity-60 dark:bg-[#2a2a2a]"
                >
                  <img
                    src={image.url}
                    alt={image.name}
                    loading="lazy"
                    decoding="async"
                    className="aspect-video w-full object-contain"
                  />
                  <span className="block truncate px-2 py-1.5 text-xs text-gray-700 dark:text-gray-200">
                    {image.name.replace(/\.png$/i, '')}
                  </span>
                  {loadingImage === image.url && (
                    <span className="absolute inset-0 flex items-center justify-center bg-white/70 dark:bg-black/50">
                      <Loader2 size={18} className="animate-spin text-[#6965db]" />
                    </span>
                  )}
                </button>
              ))}
            </div>
            {visibleImages.length < filteredImages.length && (
              <button
                onClick={() => setVisibleResultCount((count) => count + INITIAL_IMAGE_RESULTS)}
                className="mt-3 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 dark:border-[#444] dark:text-gray-300 dark:hover:bg-[#2a2a2a]"
              >
                Show more images
              </button>
            )}
          </>
        ) : filteredDiagrams.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-400">
            No diagrams match “{query}”.
          </p>
        ) : (
          <>
            <p className="mb-2 text-xs text-gray-400">
              Showing {visibleDiagrams.length} of {filteredDiagrams.length} diagrams
            </p>
            <div className="grid grid-cols-2 gap-2">
              {visibleDiagrams.map(({ block }) => (
                <button
                  key={`${block.category}-${block.name}`}
                  onClick={() => insertDiagram(block, sceneViewport(isMobile, aiOpen, aiWidth))}
                  aria-label={`Add ${block.name} diagram to canvas`}
                  className="overflow-hidden rounded-lg bg-gray-100 transition hover:ring-2 hover:ring-[#6965db] dark:bg-[#2a2a2a]"
                >
                  <DiagramThumbnail block={block} theme={theme} />
                </button>
              ))}
            </div>
            {visibleDiagrams.length < filteredDiagrams.length && (
              <button
                onClick={() => setVisibleResultCount((count) => count + INITIAL_IMAGE_RESULTS)}
                className="mt-3 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 dark:border-[#444] dark:text-gray-300 dark:hover:bg-[#2a2a2a]"
              >
                Show more diagrams
              </button>
            )}
          </>
        )}
      </div>
    </aside>
  )
}
