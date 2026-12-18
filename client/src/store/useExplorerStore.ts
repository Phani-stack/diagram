import { create } from 'zustand'
import { useAuthStore } from './useAuthStore'

export type ExplorerNode = {
  id: string
  name: string
  type: 'folder' | 'file'
  parentId: string | null
  elements?: unknown[]
  collapsed?: boolean
}

const STORAGE_KEY = 'excalidraw-clone-data'

/** Per-account storage key so each user has their own pages. */
function storageKey(): string {
  const user = useAuthStore.getState().user
  return user ? `${STORAGE_KEY}-${user.id}` : STORAGE_KEY
}

export interface PersistedData {
  nodes: ExplorerNode[]
  activeFileId: string
  viewBackgroundColor: string
  gridEnabled: boolean
  theme?: 'light' | 'dark'
}

function migrate(parsed: Record<string, unknown>): { nodes: ExplorerNode[]; activeFileId: string } | null {
  const nodes = parsed.nodes
  if (Array.isArray(nodes) && nodes.length > 0) {
    const activeFileId = typeof parsed.activeFileId === 'string' ? parsed.activeFileId : ''
    return { nodes: nodes as ExplorerNode[], activeFileId }
  }
  const pages = parsed.pages
  if (Array.isArray(pages) && pages.length > 0) {
    return {
      nodes: pages.map((p: Record<string, unknown>) => ({
        id: String(p.id),
        name: String(p.name ?? 'Page'),
        type: 'file' as const,
        parentId: null,
        elements: Array.isArray(p.elements) ? p.elements : [],
      })),
      activeFileId: String(parsed.activePageId ?? ''),
    }
  }
  return null
}

function sanitizeElement(el: unknown): unknown {
  if (!el || typeof el !== 'object') return el
  const e = { ...(el as Record<string, unknown>) } as Record<string, unknown> & {
    x: number
    y: number
    width: number
    height: number
    version: number
    type: string
    points?: { x: number; y: number }[]
  }
  e.x = Number(e.x) || 0
  e.y = Number(e.y) || 0
  e.width = Number(e.width) || 0
  e.height = Number(e.height) || 0
  e.version = Number(e.version) || 1
  if (
    (e.type === 'line' || e.type === 'arrow' || e.type === 'freedraw') &&
    Array.isArray(e.points) &&
    e.points.length > 0
  ) {
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    for (const p of e.points) {
      const x = Number(p?.x) || 0
      const y = Number(p?.y) || 0
      if (x < minX) minX = x
      if (y < minY) minY = y
      if (x > maxX) maxX = x
      if (y > maxY) maxY = y
    }
    const needsRebase = Math.abs(minX) > 0.01 || Math.abs(minY) > 0.01
    if (e.type === 'freedraw' || needsRebase) {
      e.x = e.x + minX
      e.y = e.y + minY
      e.points = e.points.map((p) => ({ x: Number(p?.x || 0) - minX, y: Number(p?.y || 0) - minY }))
      if (Array.isArray(e.fixedSegments)) {
        e.fixedSegments = e.fixedSegments.map((segment) => {
          const fixed = segment as { start?: { x?: number; y?: number }; end?: { x?: number; y?: number } }
          return {
            ...fixed,
            start: { x: Number(fixed.start?.x || 0) - minX, y: Number(fixed.start?.y || 0) - minY },
            end: { x: Number(fixed.end?.x || 0) - minX, y: Number(fixed.end?.y || 0) - minY },
          }
        })
      }
      e.width = maxX - minX
      e.height = maxY - minY
    }
  }
  if (e.type === 'class') {
    e.attributes = typeof e.attributes === 'string' ? e.attributes : ''
    e.methods = typeof e.methods === 'string' ? e.methods : ''
    e.title = typeof e.title === 'string' ? e.title : 'ClassName'
  }
  if (e.type === 'text') {
    e.text = typeof e.text === 'string' ? e.text : ''
    e.fontSize = Number(e.fontSize) || 20
  }
  return e
}

function sanitizeNodes(nodes: ExplorerNode[]): ExplorerNode[] {
  return nodes.map((n) =>
    n.type === 'file' ? { ...n, elements: ((n.elements ?? []) as unknown[]).map(sanitizeElement) } : n
  )
}

export function loadData(): PersistedData | null {
  try {
    const raw = localStorage.getItem(storageKey())
    if (!raw) return null
    const parsed = JSON.parse(raw)
    const migrated = migrate(parsed)
    if (!migrated) return null
    return {
      nodes: sanitizeNodes(migrated.nodes),
      activeFileId: migrated.activeFileId,
      viewBackgroundColor:
        typeof parsed.viewBackgroundColor === 'string' ? parsed.viewBackgroundColor : '#ffffff',
      gridEnabled: parsed.gridEnabled !== false,
    }
  } catch {
    /* corrupted storage ignored */
  }
  return null
}

export function saveData(data: PersistedData) {
  try {
    localStorage.setItem(storageKey(), JSON.stringify(data))
  } catch {
    /* storage unavailable */
  }
}

function makeFile(name: string, parentId: string | null): ExplorerNode {
  return {
    id: `node-${Date.now()}-${Math.floor(Math.random() * 1000000)}`,
    name,
    type: 'file',
    parentId,
    elements: [],
  }
}

function nextFileName(nodes: ExplorerNode[]): string {
  let n = 1
  const names = new Set(nodes.map((nd) => nd.name))
  while (names.has(`Page ${n}`)) n++
  return `Page ${n}`
}

export function collectIds(nodes: ExplorerNode[], id: string): string[] {
  const out = [id]
  for (const n of nodes) {
    if (n.parentId === id) out.push(...collectIds(nodes, n.id))
  }
  return out
}

// Start empty; the backend workspace hydrates the real data on login.
const initialNodes: ExplorerNode[] = [makeFile('Page 1', null)]
const initialActive = initialNodes[0].id

interface ExplorerStoreState {
  nodes: ExplorerNode[]
  activeFileId: string
  addFile: (parentId?: string | null) => string
  addFolder: (parentId?: string | null) => string
  deleteNode: (id: string) => void
  renameNode: (id: string, name: string) => void
  setActiveFile: (id: string) => void
  toggleFolder: (id: string) => void
  updateFileElements: (id: string, elements: unknown[]) => void
}

export const useExplorerStore = create<ExplorerStoreState>((set) => ({
  nodes: initialNodes,
  activeFileId: initialActive,
  addFile: (parentId = null) => {
    let newId = ''
    set((state) => {
      const file = makeFile(nextFileName(state.nodes), parentId)
      newId = file.id
      return { nodes: [...state.nodes, file], activeFileId: file.id }
    })
    return newId
  },
  addFolder: (parentId = null) => {
    let newId = ''
    set((state) => {
      let n = 1
      const names = new Set(state.nodes.map((nd) => nd.name))
      let name = 'New Folder'
      while (names.has(name)) {
        n++
        name = `New Folder ${n}`
      }
      newId = `node-${Date.now()}-${Math.floor(Math.random() * 1000000)}`
      return {
        nodes: [
          ...state.nodes,
          { id: newId, name, type: 'folder' as const, parentId, collapsed: false },
        ],
      }
    })
    return newId
  },
  deleteNode: (id) =>
    set((state) => {
      const descendants = collectIds(state.nodes, id)
      let nodes = state.nodes.filter((n) => !descendants.includes(n.id))
      let activeFileId = state.activeFileId
      const files = nodes.filter((n) => n.type === 'file')
      if (files.length === 0) {
        const fresh = makeFile('Page 1', null)
        nodes = [...nodes, fresh]
        activeFileId = fresh.id
      } else if (!nodes.some((n) => n.id === activeFileId && n.type === 'file')) {
        activeFileId = files[0].id
      }
      return { nodes, activeFileId }
    }),
  renameNode: (id, name) =>
    set((state) => ({
      nodes: state.nodes.map((n) => (n.id === id ? { ...n, name } : n)),
    })),
  setActiveFile: (id) => set({ activeFileId: id }),
  toggleFolder: (id) =>
    set((state) => ({
      nodes: state.nodes.map((n) =>
        n.id === id && n.type === 'folder' ? { ...n, collapsed: !n.collapsed } : n
      ),
    })),
  updateFileElements: (id, elements) =>
    set((state) => ({
      nodes: state.nodes.map((n) => (n.id === id && n.type === 'file' ? { ...n, elements } : n)),
    })),
}))

/**
 * Reloads the explorer from the current user's storage. Call this after login
 * so each account sees only its own pages.
 */
export function hydrateExplorer(): {
  nodes: ExplorerNode[]
  activeFileId: string
  viewBackgroundColor?: string
  gridEnabled?: boolean
} {
  const data = loadData()
  const nodes = data?.nodes ?? [makeFile('Page 1', null)]
  const active =
    data && nodes.some((n) => n.id === data.activeFileId && n.type === 'file')
      ? data.activeFileId
      : (nodes.find((n) => n.type === 'file')?.id ?? nodes[0].id)
  useExplorerStore.setState({ nodes, activeFileId: active })
  return {
    nodes,
    activeFileId: active,
    viewBackgroundColor: data?.viewBackgroundColor,
    gridEnabled: data?.gridEnabled,
  }
}

/** Hydrates the explorer from server-provided workspace data. */
export function hydrateFromData(data: Record<string, unknown> | null): {
  nodes: ExplorerNode[]
  activeFileId: string
  viewBackgroundColor?: string
  gridEnabled?: boolean
  theme?: 'light' | 'dark'
} {
  const migrated = data ? migrate(data) : null
  const nodes = migrated ? sanitizeNodes(migrated.nodes) : [makeFile('Page 1', null)]
  const active =
    migrated && nodes.some((n) => n.id === migrated.activeFileId && n.type === 'file')
      ? migrated.activeFileId
      : (nodes.find((n) => n.type === 'file')?.id ?? nodes[0].id)
  useExplorerStore.setState({ nodes, activeFileId: active })
  return {
    nodes,
    activeFileId: active,
    viewBackgroundColor:
      typeof data?.viewBackgroundColor === 'string' ? data.viewBackgroundColor : undefined,
    gridEnabled: data?.gridEnabled !== false,
    theme: data?.theme === 'dark' ? 'dark' : data?.theme === 'light' ? 'light' : undefined,
  }
}
