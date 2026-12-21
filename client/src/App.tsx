import { useEffect, useRef, useState } from 'react'
import { Loader2, Menu, SlidersHorizontal, Sparkles, X, Sun, Moon } from 'lucide-react'
import Canvas from './components/Canvas'
import Toolbar from './components/Toolbar'
import UndoRedo from './components/UndoRedo'
import ZoomControls from './components/ZoomControls'
import PropertiesPanel from './components/PropertiesPanel'
import ExplorerPanel from './components/ExplorerPanel'
import AiPanel from './components/AiPanel'
import LoginScreen from './components/LoginScreen'
import AiSettingsModal from './components/AiSettingsModal'
import AssetLibraryPanel, { ASSET_LIBRARY_WIDTH } from './components/AssetLibraryPanel'
import Minimap from './components/Minimap'
import ShareButton from './components/ShareButton'
import ShareDialog from './components/ShareDialog'
import { measureTextBox } from './core/elements'
import { useAppStore } from './store/useAppStore'
import { useSceneStore } from './store/useSceneStore'
import { useAuthStore } from './store/useAuthStore'
import { useExplorerStore, hydrateFromData, type ExplorerNode } from './store/useExplorerStore'
import { api } from './lib/api'
import { useIsMobile } from './hooks/useMediaQuery'
import { canvasBackground } from './render/theme'
import type { ExcalidrawDataElement } from './core/types'
import { ungroupLegacyLibraryParts } from './lib/legacyLibraryGroups'

export default function App() {
  const viewBackgroundColor = useAppStore((s) => s.viewBackgroundColor)
  const theme = useAppStore((s) => s.theme)
  const setAppState = useAppStore((s) => s.setAppState)
  const viewOnly = useAppStore((s) => s.viewOnly)
  const shareToken = useAppStore((s) => s.shareToken)
  const setViewOnly = useAppStore((s) => s.setViewOnly)
  const token = useAuthStore((s) => s.token)
  const userId = useAuthStore((s) => s.user?.id)
  const loading = useAuthStore((s) => s.loading)
  const init = useAuthStore((s) => s.init)
  const [aiOpen, setAiOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [explorerOpen, setExplorerOpen] = useState(false)
  const [libraryOpen, setLibraryOpen] = useState(false)
  const [propertiesOpen, setPropertiesOpen] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [workspaceRetry, setWorkspaceRetry] = useState(0)
  const [loadedWorkspaceKey, setLoadedWorkspaceKey] = useState('')
  const [workspaceLoadError, setWorkspaceLoadError] = useState<string | null>(null)
  const [workspaceSaveError, setWorkspaceSaveError] = useState<string | null>(null)
  const workspaceKey = userId == null ? '' : `${userId}:${workspaceRetry}`
  const workspaceReady = !!userId && loadedWorkspaceKey === workspaceKey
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
        if (isMobile) setAiOpen(false)
        setLibraryOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isMobile])
  const [aiWidth, setAiWidth] = useState(() => {
    const saved = Number(sessionStorage.getItem('excalidraw-ai-width'))
    return saved >= 300 && saved <= 640 ? saved : 380
  })

  useEffect(() => {
    try {
      sessionStorage.setItem('excalidraw-ai-width', String(aiWidth))
    } catch {
      /* ignore */
    }
  }, [aiWidth])

  useEffect(() => {
    init()
  }, [init])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  // ------------------------------------------------------------------ share link handling
  useEffect(() => {
    let cancelled = false
    const tokenFromPath = window.location.pathname.match(/\/s\/([^/]+)$/)?.[1]
    const tokenFromQuery = new URLSearchParams(window.location.search).get('share')
          const shareTokenValue = tokenFromPath ?? tokenFromQuery

    if (shareTokenValue && !cancelled) {
      ;(async () => {
        try {
          const { data } = await api.shareGet(shareTokenValue)
          const rawNodes =
            data.nodes && Array.isArray(data.nodes)
              ? (data.nodes as { id: string; name: string; type: string; parentId: string | null; elements?: unknown[] }[])
              : [{ id: 'page-1', name: 'Shared Page', type: 'file', parentId: null, elements: data.elements }]
          const nodes: ExplorerNode[] = rawNodes.map((n) => ({
            id: n.id,
            name: n.name,
            type: n.type === 'folder' ? 'folder' : ('file' as const),
            parentId: n.parentId,
            elements: Array.isArray(n.elements)
              ? ungroupLegacyLibraryParts(n.elements as ExcalidrawDataElement[])
              : undefined,
          }))
          const sharedElements = Array.isArray(data.elements)
            ? ungroupLegacyLibraryParts(data.elements as ExcalidrawDataElement[])
            : []
          const activeFileId =
            typeof data.activeFileId === 'string' && data.activeFileId
              ? data.activeFileId
              : nodes.find((n) => n.type === 'file')?.id ?? 'page-1'

          useExplorerStore.setState({ nodes, activeFileId })
          useSceneStore.setState({
            elements: sharedElements,
            history: { past: [], future: [] },
          })
          useAppStore.setState({
            viewBackgroundColor:
              typeof data.viewBackgroundColor === 'string' ? data.viewBackgroundColor : '#ffffff',
            gridEnabled: data.gridEnabled !== false,
          })
          useAppStore.getState().setViewOnly(true, shareTokenValue)

          // Clean URL without replacing history entry so back/forward still works.
          const url = new URL(window.location.href)
          url.searchParams.delete('share')
          if (tokenFromPath) {
            url.pathname = window.location.pathname.replace(/\/s\/[^/]+$/, '')
          }
          if (!cancelled) window.history.replaceState(null, '', url.toString())
        } catch {
          /* share load failed — fall through to normal flow */
        }
      })()
    }
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    const applyHydrated = (hydrated: ReturnType<typeof hydrateFromData>) => {
      const file =
        hydrated.nodes.find((n) => n.id === hydrated.activeFileId && n.type === 'file') ??
        hydrated.nodes.find((n) => n.type === 'file')
      if (file) {
        useSceneStore.setState({
          elements: ungroupLegacyLibraryParts(
            Array.isArray(file.elements) ? (file.elements as ExcalidrawDataElement[]) : []
          ),
          history: { past: [], future: [] },
        })
      }
      useAppStore.setState({
        viewBackgroundColor: hydrated.viewBackgroundColor ?? '#ffffff',
        gridEnabled: hydrated.gridEnabled ?? true,
        ...(hydrated.theme ? { theme: hydrated.theme } : {}),
      })
    }

    // Logged out: clear everything so the next account starts clean.
    if (!userId && !shareToken) {
      useExplorerStore.setState({ nodes: [], activeFileId: '' })
      useSceneStore.setState({ elements: [], history: { past: [], future: [] } })
      setWorkspaceLoadError(null)
      return
    }

    if (shareToken) return

    setWorkspaceLoadError(null)
    setWorkspaceSaveError(null)
    ;(async () => {
      try {
        const { data } = await api.getWorkspace()
        if (cancelled) return
        const hydrated = hydrateFromData(data && Object.keys(data).length > 0 ? data : null)
        applyHydrated(hydrated)
        setLoadedWorkspaceKey(workspaceKey)
      } catch (reason) {
        if (!cancelled) {
          setWorkspaceLoadError(
            reason instanceof Error ? reason.message : 'Your saved workspace could not be loaded.'
          )
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [userId, shareToken, workspaceRetry])

  useEffect(() => {
    if (!userId || shareToken || viewOnly || !workspaceReady) return
    let dirty = false
    let saving = false
    const mark = () => {
      dirty = true
    }
    const unsubs = [
      useExplorerStore.subscribe(mark),
      useSceneStore.subscribe(mark),
      useAppStore.subscribe(mark),
    ]
    const timer = setInterval(() => {
      if (!dirty || saving) return
      dirty = false
      saving = true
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
        theme: useAppStore.getState().theme,
      }
      api
        .saveWorkspace(payload as unknown as Record<string, unknown>)
        .then(() => setWorkspaceSaveError(null))
        .catch((reason: unknown) => {
          dirty = true
          setWorkspaceSaveError(
            reason instanceof Error ? reason.message : 'Your changes could not be saved.'
          )
        })
        .finally(() => {
          saving = false
        })
    }, 500)
    return () => {
      unsubs.forEach((u) => u())
      clearInterval(timer)
    }
  }, [userId, shareToken, viewOnly, workspaceReady])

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

  if (!token && !shareToken) {
    return <LoginScreen />
  }

  if (token && userId && !shareToken && !workspaceReady) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#f5f5f4] p-6 dark:bg-[#121212]">
        <div className="max-w-md text-center">
          {workspaceLoadError ? (
            <>
              <p role="alert" className="mb-3 text-sm text-red-700 dark:text-red-300">
                Your saved workspace could not be loaded. It has not been replaced with a blank
                workspace. {workspaceLoadError}
              </p>
              <button
                onClick={() => {
                  setWorkspaceLoadError(null)
                  setWorkspaceRetry((attempt) => attempt + 1)
                }}
                className="rounded-lg bg-[#6965db] px-4 py-2 text-sm font-medium text-white hover:bg-[#5a56c7]"
              >
                Retry loading
              </button>
            </>
          ) : (
            <Loader2 size={22} className="mx-auto animate-spin text-[#6965db]" />
          )}
        </div>
      </div>
    )
  }

  return (
    <div
      className={`w-full h-full flex ${theme === 'dark' ? 'dark' : ''}`}
      style={{ background: canvasBackground(theme, viewBackgroundColor) }}
    >
      {workspaceSaveError && (
        <div
          role="alert"
          className="fixed left-1/2 top-3 z-50 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 shadow dark:bg-red-950/80 dark:text-red-200"
        >
          Autosave failed; changes may be lost if you leave or refresh. {workspaceSaveError}
        </div>
      )}
      {!viewOnly && !isMobile && <ExplorerPanel onOpenSettings={() => setSettingsOpen(true)} />}

      {isMobile && !viewOnly && (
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
        {!viewOnly && isMobile && (
          <button
            title="Open explorer"
            onClick={() => setExplorerOpen(true)}
            className="absolute top-4 left-4 z-20 w-9 h-9 flex items-center justify-center rounded-xl bg-white text-[#1b1b1f] shadow-[0_0_0_1px_rgba(0,0,0,0.04),0_4px_16px_rgba(0,0,0,0.12)]"
          >
            <Menu size={18} />
          </button>
        )}
        {!viewOnly && (
          <>
            <Toolbar
              aiOpen={aiOpen}
              aiWidth={aiWidth}
              libraryOpen={libraryOpen}
              isMobile={isMobile}
              onOpenLibrary={() => {
                if (isMobile) setAiOpen(false)
                setLibraryOpen((open) => !open)
              }}
            />
            <UndoRedo />
            <ZoomControls />
            <PropertiesPanel open={propertiesOpen} onClose={() => setPropertiesOpen(false)} />
          </>
        )}
        {!viewOnly && !isMobile && <Minimap aiOpen={aiOpen} aiWidth={aiWidth} />}

        <div
          className="absolute top-4 z-20 flex items-center gap-2 transition-[right] duration-200"
          style={{
            right: isMobile
              ? 16
              : (aiOpen ? aiWidth : 0) + (libraryOpen ? ASSET_LIBRARY_WIDTH : 0) + 16,
          }}
        >
          {!viewOnly && (
            <>
              <button
                title="Toggle properties"
                onClick={() => setPropertiesOpen((v) => !v)}
                className={`w-9 h-9 flex items-center justify-center rounded-xl shadow-[0_0_0_1px_rgba(0,0,0,0.04),0_4px_16px_rgba(0,0,0,0.12)] ${
                  propertiesOpen
                    ? 'bg-[#6965db] text-white'
                    : 'bg-white dark:bg-[#1e1e1e] text-[#1b1b1f] dark:text-[#e5e5e5] hover:bg-[#f1f0ff] dark:hover:bg-[#2a2a2a]'
                }`}
              >
                <SlidersHorizontal size={16} />
              </button>
              <button
                title="AI diagram assistant"
                onClick={() => {
                  if (isMobile) setLibraryOpen(false)
                  setAiOpen((v) => !v)
                }}
                className={`w-9 h-9 flex items-center justify-center rounded-xl shadow-[0_0_0_1px_rgba(0,0,0,0.04),0_4px_16px_rgba(0,0,0,0.12)] ${
                  aiOpen
                    ? 'bg-[#6965db] text-white'
                    : 'bg-white dark:bg-[#1e1e1e] text-[#1b1b1f] dark:text-[#e5e5e5] hover:bg-[#f1f0ff] dark:hover:bg-[#2a2a2a]'
                }`}
              >
                <Sparkles size={16} />
              </button>
              <button
                title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                onClick={() => setAppState({ theme: theme === 'dark' ? 'light' : 'dark' })}
                className="w-9 h-9 flex items-center justify-center rounded-xl bg-white dark:bg-[#1e1e1e] text-[#1b1b1f] dark:text-[#e5e5e5] shadow-[0_0_0_1px_rgba(0,0,0,0.04),0_4px_16px_rgba(0,0,0,0.12)] hover:bg-[#f1f0ff] dark:hover:bg-[#2a2a2a]"
              >
                {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              </button>
              <ShareButton />
            </>
          )}
          {viewOnly && (
            <button
              title="Exit view-only mode"
              onClick={() => {
                setViewOnly(false)
                window.location.replace(window.location.origin)
              }}
              className="w-9 h-9 flex items-center justify-center rounded-xl bg-[#e0dfff] text-[#4a47b1] shadow-[0_0_0_1px_rgba(0,0,0,0.04),0_4px_16px_rgba(0,0,0,0.12)]"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <AiPanel
          open={aiOpen && !viewOnly}
          onClose={() => setAiOpen(false)}
          width={aiWidth}
          onWidthChange={setAiWidth}
          onOpenSettings={() => setSettingsOpen(true)}
          isMobile={isMobile}
        />

        {settingsOpen && <AiSettingsModal onClose={() => setSettingsOpen(false)} />}
        {shareOpen && <ShareDialog onClose={() => setShareOpen(false)} />}
        <AssetLibraryPanel
          open={libraryOpen}
          onClose={() => setLibraryOpen(false)}
          isMobile={isMobile}
          aiOpen={aiOpen}
          aiWidth={aiWidth}
        />
      </div>
    </div>
  )
}
