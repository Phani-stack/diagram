import { useCallback, useEffect, useState } from 'react'
import { Copy, Loader2, Share2, Trash2, X } from 'lucide-react'
import { api } from '../lib/api'
import { useSceneStore } from '../store/useSceneStore'
import { useExplorerStore } from '../store/useExplorerStore'
import { useAppStore } from '../store/useAppStore'

export default function ShareDialog({ onClose }: { onClose: () => void }) {
  const [shares, setShares] = useState<
    { id: number; token: string; url: string; page_id: string }[]
  >([])
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const elements = useSceneStore((s) => s.elements)
  const nodes = useExplorerStore((s) => s.nodes)
  const activeFileId = useExplorerStore((s) => s.activeFileId)
  const viewBackgroundColor = useAppStore((s) => s.viewBackgroundColor)
  const gridEnabled = useAppStore((s) => s.gridEnabled)

  const refreshShares = useCallback(async () => {
    try {
      const list = await api.shareList()
      setShares(list)
    } catch {
      /* shares list is optional */
    }
  }, [])

  useEffect(() => {
    refreshShares()
  }, [refreshShares])

  const absoluteUrl = (path: string) => {
    if (/^https?:\/\//i.test(path)) return path
    return `${window.location.origin}${path.startsWith('/') ? '' : '/'}${path}`
  }

  const copyUrl = (url: string) => {
    navigator.clipboard
      .writeText(absoluteUrl(url))
      .then(() => setNotice('Link copied to clipboard'))
      .catch(() => setNotice('Could not copy link'))
    setTimeout(() => setNotice(null), 2000)
  }

  const createShare = async () => {
    setCreating(true)
    setError(null)
    setNotice(null)
    try {
      const liveNodes = nodes.map((n) =>
        n.id === activeFileId && n.type === 'file' ? { ...n, elements } : n
      )
      const data = {
        nodes: liveNodes,
        activeFileId,
        viewBackgroundColor,
        gridEnabled,
        elements,
      }
      const result = await api.shareCreate(data as Record<string, unknown>, activeFileId)
      setNotice('Share link ready')
      setTimeout(() => setNotice(null), 2000)
      await refreshShares()
      copyUrl(result.url)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create share link')
    } finally {
      setCreating(false)
    }
  }

  const removeShare = async (id: number) => {
    try {
      await api.shareDelete(id)
      setNotice('Share link removed')
      setTimeout(() => setNotice(null), 2000)
      await refreshShares()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete share link')
    }
  }

  const existingForPage = shares.find((s) => s.page_id === activeFileId)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30" onClick={onClose}>
      <div
        className="w-[560px] max-w-[94vw] max-h-[88vh] overflow-y-auto p-5 bg-white rounded-2xl shadow-[0_12px_40px_rgba(0,0,0,0.2)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-[#1b1b1f]">Share page</h2>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded hover:bg-[#f1f0ff]"
          >
            <X size={16} />
          </button>
        </div>

        <p className="text-sm text-gray-600 mb-4">
          Create a view-only link for the current page. Anyone with the link can open it without
          editing tools.
        </p>

        {error && (
          <div className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2 mb-3">
            {error}
          </div>
        )}
        {notice && (
          <div className="text-xs text-green-700 bg-green-50 border border-green-100 rounded-lg px-3 py-2 mb-3">
            {notice}
          </div>
        )}

        <div className="mb-4">
          <button
            onClick={createShare}
            disabled={creating}
            className="w-full h-10 flex items-center justify-center gap-2 rounded-lg bg-[#6965db] text-white text-sm font-medium disabled:opacity-50"
          >
            {creating ? (
              <Loader2 size={16} className="animate-spin stroke-white" />
            ) : (
              <Share2 size={16} />
            )}
            {creating
              ? 'Creating link…'
              : existingForPage
                ? 'Update view-only link'
                : 'Create view-only link'}
          </button>
          {existingForPage && (
            <p className="text-[11px] text-gray-400 mt-1.5 text-center">
              A link already exists for this page — updating keeps the same URL.
            </p>
          )}
        </div>

        <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-400 mb-1.5">
          Share links
        </div>

        {shares.length === 0 ? (
          <div className="text-sm text-gray-400 py-2">No share links yet.</div>
        ) : (
          <div className="space-y-1.5">
            {shares.map((s) => (
              <div
                key={s.id}
                className="flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-200"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 text-sm text-[#1b1b1f] truncate">
                    <span className="text-[#6965db] font-medium">🔗</span>
                    <span className="truncate">{absoluteUrl(s.url)}</span>
                  </div>
                  <div className="text-[11px] text-gray-400 truncate">
                    Open in view-only mode — no editing tools
                  </div>
                </div>
                <button
                  title="Copy link"
                  onClick={() => copyUrl(s.url)}
                  className="w-7 h-7 flex items-center justify-center rounded-md text-gray-400 hover:bg-[#f1f0ff]"
                >
                  <Copy size={13} />
                </button>
                <button
                  title="Delete link"
                  onClick={() => removeShare(s.id)}
                  className="w-7 h-7 flex items-center justify-center rounded-md text-gray-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
