const cache = new Map<string, HTMLImageElement>()
const listeners = new Set<() => void>()

/** Returns a loaded image for the data URL, or null while it is still loading. */
export function getImage(dataUrl: string): HTMLImageElement | null {
  if (!dataUrl) return null
  const existing = cache.get(dataUrl)
  if (existing) {
    return existing.complete && existing.naturalWidth > 0 ? existing : null
  }
  const img = new Image()
  img.onload = () => {
    listeners.forEach((l) => l())
  }
  img.src = dataUrl
  cache.set(dataUrl, img)
  return null
}

/** Subscribe to image load events so the canvas can repaint. */
export function onImageLoad(cb: () => void): () => void {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}
