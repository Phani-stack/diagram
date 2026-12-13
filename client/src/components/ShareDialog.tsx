import { useCallback, useEffect, useState } from 'react'
import { Copy, Loader2, Share2, X } from 'lucide-react'
import { api } from '../lib/api'
import { useSceneStore } from '../store/useSceneStore'
import { useExplorerStore } from '../store/useExplorerStore'
import { useAppStore } from '../store/useAppStore'

type ShareLink = { id: number; token: string; url: string; page_id: string }

export default function ShareDialog({ onClose }: { onClose: () => void }) {
  const [share, setShare] = useState<ShareLink | null>(null)
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const elements = useSceneStore((s) => s.elements)
  const nodes = useExplorerStore((s) => s.nodes)
  const activeFileId = useExplorerStore((s) => s.activeFileId)
  const viewBackgroundColor = useAppStore((s) => s.viewBackgroundColor)
  const gridEnabled = useAppStore((s) => s.gridEnabled)

  const absoluteUrl = (path: string) => {
    if (/^https?:\/\//i.test(path)) return path
    return `${window.location.origin}${path.startsWith('/') ? '' : '/'}${path}`
  }

  const loadShare = useCallback(async () => {
    try {
      const list = await api.shareList()
      setShare(list.find((s) => s.page_id === activeFileId) ?? null)
    } catch {
      /* no link yet */
    } finally {
      setLoading(false)
    }
  }, [activeFileId])

  useEffect(() => {
    loadShare()
  }, [loadShare])

  const copyUrl = (url: string) => {
    navigator.clipboard
      .writeText(absoluteUrl(url))
      .then(() => setNotice('Link copied to clipboard'))
      .catch(() => setNotice('Could not copy link'))
    setTimeout(() => setNotice(null), 2000)
  }

  const createOrUpdate = async () => {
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
      setShare(result)
      copyUrl(result.url)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create share link')
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30" onClick={onClose}>
      <div
        className="w-[520px] max-w-[94vw] p-5 bg-white rounded-2xl shadow-[0_12px_40px_rgba(0,0,0,0.2)]"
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
          Anyone with this link can open the page in view-only mode, without editing tools.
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

        {loading ? (
          <div className="flex items-center gap-2 text-sm text-gray-500 py-4 justify-center">
            <Loader2 size={16} className="animate-spin" /> Loading…
          </div>
        ) : share ? (
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-gray-400 mb-1.5">
              View-only link
            </label>
            <div className="flex items-center gap-2">
              <input
                readOnly
                value={absoluteUrl(share.url)}
                onFocus={(e) => e.target.select()}
                className="flex-1 min-w-0 h-10 px-3 rounded-lg border border-gray-200 text-sm text-[#1b1b1f] bg-[#fafafa] outline-none"
              />
              <button
                onClick={() => copyUrl(share.url)}
                className="h-10 px-4 flex items-center gap-2 rounded-lg bg-[#6965db] text-white text-sm font-medium hover:bg-[#5a56c7]"
              >
                <Copy size={15} /> Copy
              </button>
            </div>
            <button
              onClick={createOrUpdate}
              disabled={creating}
              className="mt-3 text-xs text-[#4a47b1] hover:underline disabled:opacity-50"
            >
              {creating ? 'Updating…' : 'Update link with current page'}
            </button>
          </div>
        ) : (
          <button
            onClick={createOrUpdate}
            disabled={creating}
            className="w-full h-10 flex items-center justify-center gap-2 rounded-lg bg-[#6965db] text-white text-sm font-medium disabled:opacity-50"
          >
            {creating ? (
              <Loader2 size={16} className="animate-spin stroke-white" />
            ) : (
              <Share2 size={16} />
            )}
            {creating ? 'Creating link…' : 'Create view-only link'}
          </button>
        )}
      </div>
    </div>
  )
}
