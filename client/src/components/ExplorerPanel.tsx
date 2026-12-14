import { useRef, useState } from 'react'
import type React from 'react'
import {
  ChevronRight,
  FileText,
  FilePlus,
  Folder,
  FolderOpen,
  FolderPlus,
  Pencil,
  Plus,
  Search,
  Trash2,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  LogOut,
} from 'lucide-react'
import { useExplorerStore, collectIds } from '../store/useExplorerStore'
import type { ExplorerNode } from '../store/useExplorerStore'
import { useSceneStore } from '../store/useSceneStore'
import { useAppStore } from '../store/useAppStore'
import { useAuthStore } from '../store/useAuthStore'
import type { ExcalidrawDataElement } from '../core/types'

const ROW_H = 30
const INDENT = 14

export default function ExplorerPanel({
  onOpenSettings,
  forceExpanded = false,
  onMobileClose,
}: {
  onOpenSettings: () => void
  forceExpanded?: boolean
  onMobileClose?: () => void
}) {
  const nodes = useExplorerStore((s) => s.nodes)
  const activeFileId = useExplorerStore((s) => s.activeFileId)
  const addFile = useExplorerStore((s) => s.addFile)
  const addFolder = useExplorerStore((s) => s.addFolder)
  const deleteNode = useExplorerStore((s) => s.deleteNode)
  const renameNode = useExplorerStore((s) => s.renameNode)
  const setActiveFile = useExplorerStore((s) => s.setActiveFile)
  const toggleFolder = useExplorerStore((s) => s.toggleFolder)
  const updateFileElements = useExplorerStore((s) => s.updateFileElements)
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [search, setSearch] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [width, setWidth] = useState(() => {
    const saved = Number(localStorage.getItem('excalidraw-explorer-width'))
    return saved >= 180 && saved <= 460 ? saved : 240
  })
  const draggingRef = useRef(false)

  const openFile = (id: string) => {
    if (id === activeFileId) return
    updateFileElements(activeFileId, useSceneStore.getState().elements)
    const target = nodes.find((n) => n.id === id)
    useSceneStore.setState({
      elements: (target?.elements as ExcalidrawDataElement[]) ?? [],
      history: { past: [], future: [] },
    })
    useAppStore.getState().setAppState({ selectedElementIds: {} })
    setActiveFile(id)
  }

  const scrollToNode = (id: string) => {
    requestAnimationFrame(() => {
      document.querySelector(`[data-node-id="${id}"]`)?.scrollIntoView({ block: 'nearest' })
    })
  }

  const createFile = (parentId: string | null) => {
    updateFileElements(activeFileId, useSceneStore.getState().elements)
    const newId = addFile(parentId)
    useSceneStore.setState({ elements: [], history: { past: [], future: [] } })
    useAppStore.getState().setAppState({ selectedElementIds: {} })
    setSidebarCollapsed(false)
    setMenuOpen(false)
    const node = useExplorerStore.getState().nodes.find((n) => n.id === newId)
    setRenamingId(newId)
    setRenameValue(node?.name ?? '')
    scrollToNode(newId)
    return newId
  }

  const createFolder = (parentId: string | null) => {
    const newId = addFolder(parentId)
    setSidebarCollapsed(false)
    setMenuOpen(false)
    setRenamingId(newId)
    setRenameValue(useExplorerStore.getState().nodes.find((n) => n.id === newId)?.name ?? '')
    scrollToNode(newId)
    return newId
  }

  const removeNode = (id: string) => {
    const st = useExplorerStore.getState()
    const descendants = collectIds(st.nodes, id)
    if (!descendants.includes(st.activeFileId)) {
      updateFileElements(st.activeFileId, useSceneStore.getState().elements)
    }
    deleteNode(id)
    const st2 = useExplorerStore.getState()
    const file = st2.nodes.find((n) => n.id === st2.activeFileId && n.type === 'file')
    useSceneStore.setState({
      elements: (file?.elements as ExcalidrawDataElement[]) ?? [],
      history: { past: [], future: [] },
    })
    useAppStore.getState().setAppState({ selectedElementIds: {} })
  }

  const startRename = (id: string) => {
    const node = nodes.find((n) => n.id === id)
    if (!node) return
    setRenamingId(id)
    setRenameValue(node.name)
  }

  const commitRename = (id: string) => {
    const node = nodes.find((n) => n.id === id)
    const name = renameValue.trim() || node?.name || 'Untitled'
    renameNode(id, name)
    setRenamingId(null)
  }

  const row = (n: ExplorerNode, depth: number) => {
    const isFolder = n.type === 'folder'
    const isActive = n.id === activeFileId
    if (renamingId === n.id) {
      return (
        <div
          key={n.id}
          data-node-id={n.id}
          className="flex items-center gap-1.5 pr-1.5 mx-1.5 rounded-md bg-[#eef0ff] dark:bg-[#2a2a3a]"
          style={{ height: ROW_H, paddingLeft: 8 + depth * INDENT }}
        >
          <span className="w-4 h-4 shrink-0" />
          {isFolder ? (
            <Folder size={16} className="shrink-0 text-[#e0a94a]" />
          ) : (
            <FileText size={16} className="shrink-0 text-[#6b9bd1]" />
          )}
          <input
            autoFocus
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onFocus={(e) => e.target.select()}
            onBlur={() => commitRename(n.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
              if (e.key === 'Escape') setRenamingId(null)
            }}
            className="flex-1 min-w-0 bg-white dark:bg-[#1e1e1e] dark:text-[#e5e5e5] text-[14px] outline-none border border-[#6965db] rounded px-1.5 py-0.5 shadow-sm"
          />
        </div>
      )
    }
    return (
      <div
        key={n.id}
        data-node-id={n.id}
        className={`group relative flex items-center gap-1.5 pr-1.5 mx-1.5 rounded-md cursor-pointer select-none text-[14px] transition-colors ${
          isActive
            ? 'bg-[#eef0ff] dark:bg-[#2a2a3a] text-[#3b3b8f] dark:text-[#c9c7ff] font-medium'
            : 'text-[#3b3b3b] dark:text-[#c9c9d1] hover:bg-[#f2f2f5] dark:hover:bg-[#2a2a2a]'
        }`}
        style={{ height: ROW_H, paddingLeft: 8 + depth * INDENT }}
        onClick={() => (isFolder ? toggleFolder(n.id) : openFile(n.id))}
        onDoubleClick={() => startRename(n.id)}
        title={isFolder ? 'Click to expand, double-click to rename' : 'Click to open, double-click to rename'}
      >
        {isActive && (
          <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-[#6965db]" />
        )}
        <span className="w-4 h-4 flex items-center justify-center shrink-0">
          {isFolder && (
            <ChevronRight
              size={14}
              className={`text-[#9a9aa5] transition-transform ${!n.collapsed ? 'rotate-90' : ''}`}
            />
          )}
        </span>
        {isFolder ? (
          n.collapsed ? (
            <Folder size={16} className="shrink-0 text-[#e0a94a]" />
          ) : (
            <FolderOpen size={16} className="shrink-0 text-[#e0a94a]" />
          )
        ) : (
          <FileText size={16} className="shrink-0 text-[#6b9bd1]" />
        )}
        <span className="flex-1 min-w-0 truncate">{n.name}</span>
        <span className="hidden group-hover:flex items-center gap-0.5">
          {isFolder && (
            <>
              <button
                title="New page inside"
                onClick={(e) => {
                  e.stopPropagation()
                  if (n.collapsed) toggleFolder(n.id)
                  createFile(n.id)
                }}
                className="w-6 h-6 flex items-center justify-center rounded-md text-[#6b6b6b] hover:bg-black/10"
              >
                <Plus size={13} />
              </button>
              <button
                title="New subfolder"
                onClick={(e) => {
                  e.stopPropagation()
                  if (n.collapsed) toggleFolder(n.id)
                  createFolder(n.id)
                }}
                className="w-6 h-6 flex items-center justify-center rounded-md text-[#6b6b6b] hover:bg-black/10"
              >
                <FolderPlus size={13} />
              </button>
            </>
          )}
          <button
            title="Rename"
            onClick={(e) => {
              e.stopPropagation()
              startRename(n.id)
            }}
            className="w-6 h-6 flex items-center justify-center rounded-md text-[#6b6b6b] hover:bg-black/10"
          >
            <Pencil size={12} />
          </button>
          <button
            title="Delete"
            onClick={(e) => {
              e.stopPropagation()
              removeNode(n.id)
            }}
            className="w-6 h-6 flex items-center justify-center rounded-md text-[#6b6b6b] hover:bg-red-100 hover:text-red-600"
          >
            <Trash2 size={12} />
          </button>
        </span>
      </div>
    ) as React.ReactNode
  }

  const renderTree = (parentId: string | null, depth: number): React.ReactNode => {
    const children = nodes.filter((n) => n.parentId === parentId)
    const folders = children.filter((n) => n.type === 'folder')
    const files = children.filter((n) => n.type === 'file')
    return (
      <>
        {folders.map((f) => (
          <div key={f.id}>
            {row(f, depth)}
            {!f.collapsed && renderTree(f.id, depth + 1)}
          </div>
        ))}
        {files.map((f) => row(f, depth))}
      </>
    )
  }

  const searchResults = search.trim()
    ? nodes.filter((n) => n.name.toLowerCase().includes(search.trim().toLowerCase()))
    : null

  if (sidebarCollapsed && !forceExpanded) {
    return (
      <div className="w-12 shrink-0 h-full bg-[#fbfbfc] dark:bg-[#161616] border-r border-[#ececf0] dark:border-[#2a2a2a] flex flex-col items-center py-2 gap-1">
        <button
          title="Show explorer"
          onClick={() => setSidebarCollapsed(false)}
          className="w-9 h-9 flex items-center justify-center rounded-lg text-[#3b3b3b] dark:text-[#c9c9d1] hover:bg-[#f2f2f5] dark:hover:bg-[#2a2a2a]"
        >
          <PanelLeftOpen size={17} />
        </button>
        <button
          title="New page"
          onClick={() => createFile(null)}
          className="w-9 h-9 flex items-center justify-center rounded-lg text-[#3b3b3b] dark:text-[#c9c9d1] hover:bg-[#f2f2f5] dark:hover:bg-[#2a2a2a]"
        >
          <FilePlus size={17} />
        </button>
        <button
          title="New folder"
          onClick={() => createFolder(null)}
          className="w-9 h-9 flex items-center justify-center rounded-lg text-[#3b3b3b] dark:text-[#c9c9d1] hover:bg-[#f2f2f5] dark:hover:bg-[#2a2a2a]"
        >
          <FolderPlus size={17} />
        </button>
        <div className="flex-1" />
        <button
          title="AI settings"
          onClick={onOpenSettings}
          className="w-9 h-9 flex items-center justify-center rounded-lg text-[#3b3b3b] dark:text-[#c9c9d1] hover:bg-[#f2f2f5] dark:hover:bg-[#2a2a2a]"
        >
          <Settings size={17} />
        </button>
        <button
          title="Log out"
          onClick={logout}
          className="w-9 h-9 flex items-center justify-center rounded-lg text-[#3b3b3b] dark:text-[#c9c9d1] hover:bg-[#f2f2f5] dark:hover:bg-[#2a2a2a]"
        >
          <LogOut size={17} />
        </button>
      </div>
    )
  }

  return (
    <div
      className="relative shrink-0 h-full bg-[#fbfbfc] dark:bg-[#161616] border-r border-[#ececf0] dark:border-[#2a2a2a] flex flex-col text-[#3b3b3b] dark:text-[#c9c9d1]"
      style={{ width: forceExpanded ? 'min(82vw, 300px)' : width }}
    >
      {/* Header */}
      <div className="flex items-center justify-between pl-3.5 pr-2 h-11 shrink-0">
        <span className="text-[12px] font-semibold uppercase tracking-wider text-[#8a8a95] dark:text-[#9a9aa5]">
          Explorer
        </span>
        <div className="flex items-center gap-0.5">
          <div className="relative">
            <button
              title="New"
              onClick={() => setMenuOpen((v) => !v)}
              className="w-7 h-7 flex items-center justify-center rounded-md text-[#3b3b3b] dark:text-[#c9c9d1] hover:bg-[#f2f2f5] dark:hover:bg-[#2a2a2a]"
            >
              <Plus size={16} />
            </button>
            {menuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 top-full mt-1 z-50 w-40 py-1 bg-white dark:bg-[#1e1e1e] rounded-lg shadow-[0_0_0_1px_rgba(0,0,0,0.05),0_8px_24px_rgba(0,0,0,0.14)]">
                  <button
                    onClick={() => createFile(null)}
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-sm text-[#3b3b3b] dark:text-[#c9c9d1] hover:bg-[#f2f2f5] dark:hover:bg-[#2a2a2a]"
                  >
                    <FilePlus size={14} /> New page
                  </button>
                  <button
                    onClick={() => createFolder(null)}
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-sm text-[#3b3b3b] dark:text-[#c9c9d1] hover:bg-[#f2f2f5] dark:hover:bg-[#2a2a2a]"
                  >
                    <FolderPlus size={14} /> New folder
                  </button>
                </div>
              </>
            )}
          </div>
          <button
            title="Hide explorer"
            onClick={() => (onMobileClose ? onMobileClose() : setSidebarCollapsed(true))}
            className="w-7 h-7 flex items-center justify-center rounded-md text-[#3b3b3b] dark:text-[#c9c9d1] hover:bg-[#f2f2f5] dark:hover:bg-[#2a2a2a]"
          >
            <PanelLeftClose size={16} />
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="px-2.5 pb-2 shrink-0">
        <div className="flex items-center gap-1.5 h-8 px-2 rounded-lg bg-[#f2f2f5] dark:bg-[#242424] border border-transparent focus-within:border-[#6965db] focus-within:bg-white dark:focus-within:bg-[#1e1e1e]">
          <Search size={14} className="text-[#9a9aa5] shrink-0" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search"
            className="flex-1 min-w-0 bg-transparent text-[13px] outline-none placeholder:text-[#9a9aa5]"
          />
        </div>
      </div>

      {/* Tree */}
      <div className="flex-1 overflow-y-auto pb-2">
        {searchResults ? (
          searchResults.length === 0 ? (
            <div className="px-4 py-6 text-center text-[13px] text-[#9a9aa5]">No matches</div>
          ) : (
            searchResults.map((n) => row(n, 0))
          )
        ) : nodes.length === 0 ? (
          <div className="px-4 py-8 text-center text-[13px] text-[#9a9aa5]">
            No pages yet.
            <br />
            <button
              onClick={() => createFile(null)}
              className="mt-2 text-[#4a47b1] font-medium hover:underline"
            >
              Create your first page
            </button>
          </div>
        ) : (
          renderTree(null, 0)
        )}
      </div>

      {/* Footer */}
      <div className="border-t border-[#ececf0] dark:border-[#2a2a2a] p-2 shrink-0">
        <div className="flex items-center gap-2 px-1.5 py-1 rounded-lg hover:bg-[#f2f2f5] dark:hover:bg-[#2a2a2a]">
          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#6965db] to-[#8b87e8] text-white text-[12px] font-medium flex items-center justify-center shrink-0">
            {(user?.email?.[0] ?? '?').toUpperCase()}
          </div>
          <span className="flex-1 min-w-0 truncate text-[13px] text-[#3b3b3b] dark:text-[#c9c9d1]" title={user?.email}>
            {user?.email ?? 'Signed in'}
          </span>
          <button
            title="AI provider settings"
            onClick={onOpenSettings}
            className="w-7 h-7 flex items-center justify-center rounded-md text-[#6b6b6b] hover:bg-black/10"
          >
            <Settings size={15} />
          </button>
          <button
            title="Log out"
            onClick={logout}
            className="w-7 h-7 flex items-center justify-center rounded-md text-[#6b6b6b] hover:bg-red-100 hover:text-red-600"
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>

      {/* Resize handle */}
      {!forceExpanded && (
        <div
          title="Drag to resize"
          className="absolute top-0 right-0 h-full w-1 cursor-col-resize hover:bg-[#6965db]/40"
          onPointerDown={(e) => {
            draggingRef.current = true
            ;(e.target as Element).setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return
            setWidth(Math.min(460, Math.max(180, e.clientX)))
          }}
          onPointerUp={() => {
            draggingRef.current = false
            try {
              localStorage.setItem('excalidraw-explorer-width', String(width))
            } catch {
              /* storage unavailable */
            }
          }}
        />
      )}
    </div>
  )
}
