import { Undo2, Redo2 } from 'lucide-react'
import { useSceneStore } from '../store/useSceneStore'

export default function UndoRedo() {
  const undo = useSceneStore((s) => s.undo)
  const redo = useSceneStore((s) => s.redo)
  const canUndo = useSceneStore((s) => s.history.past.length > 0)
  const canRedo = useSceneStore((s) => s.history.future.length > 0)
  return (
    <div className="absolute top-4 left-14 md:left-4 z-10 flex items-center p-1 bg-white dark:bg-[#1e1e1e] rounded-xl shadow-[0_0_0_1px_rgba(0,0,0,0.04),0_4px_16px_rgba(0,0,0,0.12)]">
      <button
        title="Undo — Ctrl+Z"
        onClick={undo}
        disabled={!canUndo}
        className="w-10 h-10 flex items-center justify-center rounded-lg text-[#1b1b1f] dark:text-[#e5e5e5] hover:bg-[#f1f0ff] dark:hover:bg-[#2a2a2a] disabled:opacity-30 disabled:hover:bg-transparent"
      >
        <Undo2 size={18} strokeWidth={1.8} />
      </button>
      <button
        title="Redo — Ctrl+Shift+Z"
        onClick={redo}
        disabled={!canRedo}
        className="w-10 h-10 flex items-center justify-center rounded-lg text-[#1b1b1f] dark:text-[#e5e5e5] hover:bg-[#f1f0ff] dark:hover:bg-[#2a2a2a] disabled:opacity-30 disabled:hover:bg-transparent"
      >
        <Redo2 size={18} strokeWidth={1.8} />
      </button>
    </div>
  )
}
