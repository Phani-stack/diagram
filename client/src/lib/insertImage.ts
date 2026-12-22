import { useAppStore } from '../store/useAppStore'
import { useSceneStore } from '../store/useSceneStore'
import { createImage, createText } from '../core/elements'
import { placeElementsWithoutOverlap, type SceneViewport } from './placement'

function readAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

function loadSize(dataUrl: string): Promise<{ w: number; h: number }> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve({ w: img.naturalWidth || 320, h: img.naturalHeight || 240 })
    img.onerror = () => resolve({ w: 320, h: 240 })
    img.src = dataUrl
  })
}

/** Inserts an image file onto the board, centered in the current viewport. */
export async function insertImageFile(
  file: File,
  options: { avoidOverlap?: boolean; viewport?: SceneViewport } = {}
): Promise<void> {
  if (!file.type.startsWith('image/')) return
  const dataUrl = await readAsDataURL(file)
  const { w, h } = await loadSize(dataUrl)
  const app = useAppStore.getState()
  const scene = useSceneStore.getState()

  const maxDim = 120
  const scale = Math.min(1, maxDim / Math.max(w, h))
  const width = Math.max(24, Math.round(w * scale))
  const height = Math.max(24, Math.round(h * scale))

  const canvas = document.querySelector('canvas')
  const rect = canvas?.getBoundingClientRect()
  const vw = rect?.width ?? window.innerWidth
  const vh = rect?.height ?? window.innerHeight
  const viewport = options.viewport ?? {
    x: -app.scrollX / app.zoom,
    y: -app.scrollY / app.zoom,
    width: vw / app.zoom,
    height: vh / app.zoom,
  }
  const cx = viewport.x + viewport.width / 2
  const cy = viewport.y + viewport.height / 2

  const name = file.name.replace(/\.[^.]+$/, '')
  const image = createImage(cx - width / 2, cy - height / 2, width, height, dataUrl)
  const label = createText(image.x, image.y + image.height + 8, name, {
    fontSize: 16,
    width,
    textAlign: 'center',
  })
  const inserted = options.avoidOverlap
    ? placeElementsWithoutOverlap([image, label], scene.elements, { x: cx, y: cy }, viewport)
    : [image, label]
  scene.pushHistory()
  scene.setElements([...scene.elements, ...inserted])
  app.setAppState({ activeTool: 'select', selectedElementIds: { [inserted[0].id]: true } })
}
