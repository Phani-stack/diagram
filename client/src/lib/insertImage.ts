import { useAppStore } from '../store/useAppStore'
import { useSceneStore } from '../store/useSceneStore'
import { createImage } from '../core/elements'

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
export async function insertImageFile(file: File): Promise<void> {
  if (!file.type.startsWith('image/')) return
  const dataUrl = await readAsDataURL(file)
  const { w, h } = await loadSize(dataUrl)
  const app = useAppStore.getState()
  const scene = useSceneStore.getState()

  const maxDim = 480
  const scale = Math.min(1, maxDim / Math.max(w, h))
  const width = Math.max(24, Math.round(w * scale))
  const height = Math.max(24, Math.round(h * scale))

  const canvas = document.querySelector('canvas')
  const rect = canvas?.getBoundingClientRect()
  const vw = rect?.width ?? window.innerWidth
  const vh = rect?.height ?? window.innerHeight
  const cx = (vw / 2 - app.scrollX) / app.zoom
  const cy = (vh / 2 - app.scrollY) / app.zoom

  const el = createImage(cx - width / 2, cy - height / 2, width, height, dataUrl)
  scene.pushHistory()
  scene.setElements([...scene.elements, el])
  app.setAppState({ activeTool: 'select', selectedElementIds: { [el.id]: true } })
}
