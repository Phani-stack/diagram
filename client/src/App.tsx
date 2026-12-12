import { useEffect, useRef, useState } from 'react'
import { Loader2, Boxes, Menu, SlidersHorizontal, Sparkles } from 'lucide-react'
import Canvas from './components/Canvas'
import Toolbar from './components/Toolbar'
import UndoRedo from './components/UndoRedo'
import ZoomControls from './components/ZoomControls'
import PropertiesPanel from './components/PropertiesPanel'
import ExplorerPanel from './components/ExplorerPanel'
import AiPanel from './components/AiPanel'
import LoginScreen from './components/LoginScreen'
import AiSettingsModal from './components/AiSettingsModal'
import ComponentPalette from './components/ComponentPalette'
import Minimap from './components/Minimap'
import { measureTextBox } from './core/elements'
import { useAppStore } from './store/useAppStore'
import { useSceneStore } from './store/useSceneStore'
import { useAuthStore } from './store/useAuthStore'
import { useExplorerStore, hydrateFromData } from './store/useExplorerStore'
import { api } from './lib/api'
import { useIsMobile } from './hooks/useMediaQuery'
import type { ExcalidrawDataElement } from './core/types'

export default function App() {
  const viewBackgroundColor = useAppStore((s) => s.viewBackgroundColor)
  const token = useAuthStore((s) => s.token)
  const userId = useAuthStore((s) => s.user?.id)
  const loading = useAuthStore((s) => s.loading)
  const init = useAuthStore((s) => s.init)
  const [aiOpen, setAiOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [explorerOpen, setExplorerOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [propertiesOpen, setPropertiesOpen] = useState(false)
  const isMobile = useIsMobile()
  const selectedElementIds = useAppStore((s) => s.selectedElementIds)
  const prevSelectedCount = useRef(0)

  useEffect(() => {
    const count = Object.keys(selectedElementIds).length
    if (count > 0 && prevSelectedCount.current === 0) setPropertiesOpen(true)
    if (count === 0 && prevSelectedCount.current > 0) setPropertiesOpen(false)
    prevSelectedCount.current = count
  }, [selectedElementIds])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const [aiWidth, setAiWidth] = useState(() => {
    const saved = Number(sessionStorage.getItem('excalidraw-ai-width'))
    return saved >= 300 && saved <= 640 ? saved : 380
  })

  useEffect(() => {
    init()
  }, [init])

  useEffect(() => {
    try {
      sessionStorage.setItem('excalidraw-ai-width', String(aiWidth))
    } catch {
      /* ignore */
    }
  }, [aiWidth])

  useEffect(() => {
    let cancelled = false

    const applyHydrated = (hydrated: ReturnType<typeof hydrateFromData>) => {
      const file =
        hydrated.nodes.find((n) => n.id === hydrated.activeFileId && n.type === 'file') ??
        hydrated.nodes.find((n) => n.type === 'file')
      if (file) {
        useSceneStore.setState({
          elements: (file.elements as ExcalidrawDataElement[]) ?? [],
          history: { past: [], future: [] },
        })
      }
      useAppStore.setState({
        viewBackgroundColor: hydrated.viewBackgroundColor ?? '#ffffff',
        gridEnabled: hydrated.gridEnabled ?? true,
      })
    }

    // Logged out: clear everything so the next account starts clean.
    if (!userId) {
      useExplorerStore.setState({ nodes: [], activeFileId: '' })
      useSceneStore.setState({ elements: [], history: { past: [], future: [] } })
      return
    }

    // The backend is the single source of truth (per account).
    ;(async () => {
      let hydrated: ReturnType<typeof hydrateFromData>
      try {
        const { data } = await api.getWorkspace()
        hydrated = hydrateFromData(data && Object.keys(data).length > 0 ? data : null)
      } catch {
        hydrated = hydrateFromData(null)
      }
      if (!cancelled) applyHydrated(hydrated)
    })()

    let dirty = false
    const mark = () => {
      dirty = true
    }
    const unsubs = [
      useExplorerStore.subscribe(mark),
      useSceneStore.subscribe(mark),
      useAppStore.subscribe(mark),
    ]
    const timer = setInterval(() => {
      if (!dirty) return
      dirty = false
      const st = useExplorerStore.getState()
      const nodes = st.nodes.map((n) =>
        n.id === st.activeFileId && n.type === 'file'
          ? { ...n, elements: useSceneStore.getState().elements }
          : n
      )
      const payload = {
        nodes,
        activeFileId: st.activeFileId,
        viewBackgroundColor: useAppStore.getState().viewBackgroundColor,
        gridEnabled: useAppStore.getState().gridEnabled,
      }
      api.saveWorkspace(payload as unknown as Record<string, unknown>).catch(() => {})
    }, 500)
    return () => {
      cancelled = true
      unsubs.forEach((u) => u())
      clearInterval(timer)
    }
  }, [userId])

  useEffect(() => {
    let cancelled = false
    const remeasureAll = () => {
      if (cancelled) return
      const { elements, setElements } = useSceneStore.getState()
      if (!elements.some((el) => el.type === 'text')) return
      setElements(
        elements.map((el) => {
          if (el.type !== 'text') return el
          const box = measureTextBox(el.text, el.fontSize ?? 20, el.fontFamily)
          return { ...el, width: box.width, height: box.height, version: el.version + 1, updated: Date.now() }
        })
      )
    }
    document.fonts?.ready.then(remeasureAll)
    document.fonts?.load('20px "JetBrains Mono"').then(remeasureAll)
    document.fonts?.addEventListener?.('loadingdone', remeasureAll)
    return () => {
      cancelled = true
      document.fonts?.removeEventListener?.('loadingdone', remeasureAll)
    }
  }, [])

  if (loading) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#f5f5f4]">
        <Loader2 size={22} className="animate-spin text-[#6965db]" />
      </div>
    )
  }

  if (!token) {
    return <LoginScreen />
  }

  return (
    <div className="w-full h-full flex" style={{ background: viewBackgroundColor }}>
      {!isMobile && <ExplorerPanel onOpenSettings={() => setSettingsOpen(true)} />}

      {isMobile && (
        <>
          {explorerOpen && (
            <div
              className="fixed inset-0 z-40 bg-black/30"
              onClick={() => setExplorerOpen(false)}
            />
          )}
          <div
            className={`fixed inset-y-0 left-0 z-50 transition-transform duration-200 ${
              explorerOpen ? 'translate-x-0' : '-translate-x-full'
            }`}
          >
            <ExplorerPanel
              onOpenSettings={() => setSettingsOpen(true)}
              forceExpanded
              onMobileClose={() => setExplorerOpen(false)}
            />
          </div>
        </>
      )}

      <div className="flex-1 relative min-w-0">
        <Canvas />
        {isMobile && (
          <button
            title="Open explorer"
            onClick={() => setExplorerOpen(true)}
            className="absolute top-4 left-4 z-20 w-9 h-9 flex items-center justify-center rounded-xl bg-white text-[#1b1b1f] shadow-[0_0_0_1px_rgba(0,0,0,0.04),0_4px_16px_rgba(0,0,0,0.12)]"
          >
            <Menu size={18} />
          </button>
        )}
        <Toolbar aiOpen={aiOpen} aiWidth={aiWidth} isMobile={isMobile} />
        <UndoRedo />
        <ZoomControls />
        <PropertiesPanel open={propertiesOpen} onClose={() => setPropertiesOpen(false)} />
        {!isMobile && <Minimap aiOpen={aiOpen} aiWidth={aiWidth} />}

        <div
          className="absolute top-4 z-20 flex items-center gap-2 transition-[right] duration-200"
          style={{ right: isMobile ? 16 : aiOpen ? aiWidth + 16 : 16 }}
        >
          <button
            title="Search components (Ctrl+K)"
            onClick={() => setPaletteOpen(true)}
            className="w-9 h-9 flex items-center justify-center rounded-xl bg-white text-[#1b1b1f] shadow-[0_0_0_1px_rgba(0,0,0,0.04),0_4px_16px_rgba(0,0,0,0.12)] hover:bg-[#f1f0ff]"
          >
            <Boxes size={16} />
          </button>
          <button
            title="Toggle properties"
            onClick={() => setPropertiesOpen((v) => !v)}
            className={`w-9 h-9 flex items-center justify-center rounded-xl shadow-[0_0_0_1px_rgba(0,0,0,0.04),0_4px_16px_rgba(0,0,0,0.12)] ${
              propertiesOpen ? 'bg-[#6965db] text-white' : 'bg-white text-[#1b1b1f] hover:bg-[#f1f0ff]'
            }`}
          >
            <SlidersHorizontal size={16} />
          </button>
          <button
            title="AI diagram assistant"
            onClick={() => setAiOpen((v) => !v)}
            className={`w-9 h-9 flex items-center justify-center rounded-xl shadow-[0_0_0_1px_rgba(0,0,0,0.04),0_4px_16px_rgba(0,0,0,0.12)] ${
              aiOpen ? 'bg-[#6965db] text-white' : 'bg-white text-[#1b1b1f] hover:bg-[#f1f0ff]'
            }`}
          >
            <Sparkles size={16} />
          </button>
        </div>

        <AiPanel
          open={aiOpen}
          onClose={() => setAiOpen(false)}
          width={aiWidth}
          onWidthChange={setAiWidth}
          onOpenSettings={() => setSettingsOpen(true)}
          isMobile={isMobile}
        />

        {settingsOpen && <AiSettingsModal onClose={() => setSettingsOpen(false)} />}
        <ComponentPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      </div>
    </div>
  )
}
