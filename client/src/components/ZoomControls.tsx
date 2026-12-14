import { Minus, Plus } from 'lucide-react'
import { useAppStore } from '../store/useAppStore'
import { clampZoom } from '../core/math'

export default function ZoomControls() {
  const zoom = useAppStore((s) => s.zoom)
  const setAppState = useAppStore((s) => s.setAppState)
  const setZoom = (z: number) => setAppState({ zoom: clampZoom(z) })
  const reset = () => setAppState({ zoom: 1, scrollX: 0, scrollY: 0 })
  return (
    <div className="absolute bottom-4 left-4 z-10 flex items-center p-1 bg-white dark:bg-[#1e1e1e] rounded-xl shadow-[0_0_0_1px_rgba(0,0,0,0.04),0_4px_16px_rgba(0,0,0,0.12)]">
      <button
        title="Zoom out"
        onClick={() => setZoom(zoom / 1.2)}
        className="w-9 h-9 flex items-center justify-center rounded-lg text-[#1b1b1f] dark:text-[#e5e5e5] hover:bg-[#f1f0ff] dark:hover:bg-[#2a2a2a]"
      >
        <Minus size={16} strokeWidth={1.8} />
      </button>
      <button
        onClick={reset}
        title="Reset zoom"
        className="px-1 h-9 min-w-14 text-sm text-[#1b1b1f] dark:text-[#e5e5e5] rounded-lg hover:bg-[#f1f0ff] dark:hover:bg-[#2a2a2a]"
      >
        {Math.round(zoom * 100)}%
      </button>
      <button
        title="Zoom in"
        onClick={() => setZoom(zoom * 1.2)}
        className="w-9 h-9 flex items-center justify-center rounded-lg text-[#1b1b1f] dark:text-[#e5e5e5] hover:bg-[#f1f0ff] dark:hover:bg-[#2a2a2a]"
      >
        <Plus size={16} strokeWidth={1.8} />
      </button>
    </div>
  )
}
