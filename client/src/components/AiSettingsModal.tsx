import { useEffect, useState } from 'react'
import { Check, Loader2, Plus, Trash2, X } from 'lucide-react'
import {
  api,
  type ModelInfo,
  type ProviderConfigOut,
  type ProviderInfo,
} from '../lib/api'

export default function AiSettingsModal({ onClose }: { onClose: () => void }) {
  const [providers, setProviders] = useState<ProviderInfo[]>([])
  const [configs, setConfigs] = useState<ProviderConfigOut[]>([])
  const [models, setModels] = useState<ModelInfo[]>([])
  const [provider, setProvider] = useState('groq')
  const [model, setModel] = useState('auto')
  const [apiKey, setApiKey] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const refreshConfigs = async () => {
    const list = await api.listConfigs()
    setConfigs(list)
    return list
  }

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const provs = await api.providers()
        if (!cancelled) setProviders(provs)
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load providers')
      }
      try {
        const list = await api.listConfigs()
        if (cancelled) return
        setConfigs(list)
        const active = list.find((c) => c.active)
        if (active) {
          setProvider(active.provider)
          setModel(active.model || 'auto')
        }
      } catch {
        /* saved configs are optional; the form still works without them */
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  // Load available models whenever the provider changes.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const list = await api.providerModels(provider)
        if (!cancelled) setModels(list)
      } catch {
        if (!cancelled) setModels([])
      }
    })()
    return () => {
      cancelled = true
    }
  }, [provider])

  const providerLabel = (id: string) => providers.find((p) => p.id === id)?.label ?? id

  const resetForm = () => {
    setEditingId(null)
    setApiKey('')
    setModel('auto')
    setError(null)
  }

  const startEdit = (cfg: ProviderConfigOut) => {
    setEditingId(cfg.id)
    setProvider(cfg.provider)
    setModel(cfg.model || 'auto')
    setApiKey('')
    setError(null)
    setNotice(null)
  }

  const save = async () => {
    if (saving) return
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      if (editingId !== null) {
        await api.updateConfig(editingId, provider, model, apiKey.trim() || undefined)
        setNotice('Configuration updated.')
      } else {
        await api.addConfig(provider, model, apiKey.trim() || undefined)
        setNotice('Configuration saved.')
      }
      await refreshConfigs()
      resetForm()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save')
    } finally {
      setSaving(false)
    }
  }

  const activate = async (id: number) => {
    try {
      await api.activateConfig(id)
      await refreshConfigs()
      setNotice('Active configuration changed.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to activate')
    }
  }

  const remove = async (id: number) => {
    try {
      await api.deleteConfig(id)
      await refreshConfigs()
      if (editingId === id) resetForm()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30" onClick={onClose}>
      <div
        className="w-[520px] max-w-[94vw] max-h-[88vh] overflow-y-auto p-5 bg-white dark:bg-[#1e1e1e] rounded-2xl shadow-[0_12px_40px_rgba(0,0,0,0.2)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-[#1b1b1f]">AI provider settings</h2>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded hover:bg-[#f1f0ff]"
          >
            <X size={16} />
          </button>
        </div>

        {loading ? (
          <div className="flex items-center gap-2 text-sm text-gray-500 py-6 justify-center">
            <Loader2 size={16} className="animate-spin" /> Loading…
          </div>
        ) : (
          <div className="space-y-4">
            {/* Saved configurations */}
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-400 mb-1.5">
                Saved configurations
              </div>
              {configs.length === 0 ? (
                <div className="text-sm text-gray-400 py-2">No configurations yet.</div>
              ) : (
                <div className="space-y-1.5">
                  {configs.map((c) => (
                    <div
                      key={c.id}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg border ${
                        c.active ? 'border-[#6965db] bg-[#f6f5ff]' : 'border-gray-200'
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="text-sm text-[#1b1b1f] truncate">
                          {providerLabel(c.provider)}
                          <span className="text-gray-400"> · {c.model || 'auto'}</span>
                        </div>
                        <div className="text-[11px] text-gray-400 truncate">
                          {c.has_api_key ? c.api_key_masked : 'no key'}
                        </div>
                      </div>
                      {c.active ? (
                        <span className="flex items-center gap-1 text-[11px] text-[#4a47b1] font-medium">
                          <Check size={12} /> Active
                        </span>
                      ) : (
                        <button
                          onClick={() => activate(c.id)}
                          className="h-7 px-2.5 rounded-md text-xs text-[#4a47b1] border border-[#6965db] hover:bg-[#e0dfff]"
                        >
                          Activate
                        </button>
                      )}
                      <button
                        title="Edit"
                        onClick={() => startEdit(c)}
                        className="h-7 px-2 rounded-md text-xs text-[#1b1b1f] hover:bg-[#f1f0ff]"
                      >
                        Edit
                      </button>
                      <button
                        title="Delete"
                        onClick={() => remove(c.id)}
                        className="w-7 h-7 flex items-center justify-center rounded-md text-gray-500 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Add / edit form */}
            <div className="border-t border-gray-100 pt-3">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-400 mb-1.5">
                {editingId !== null ? 'Edit configuration' : 'Add configuration'}
              </div>
              <div className="space-y-2.5">
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">Provider</label>
                  <select
                    value={provider}
                    onChange={(e) => {
                      setProvider(e.target.value)
                      setModel('auto')
                    }}
                    className="w-full h-9 px-3 rounded-lg border border-gray-200 dark:border-[#444] text-sm bg-white dark:bg-[#1e1e1e] dark:text-[#e5e5e5] outline-none focus:border-[#6965db]"
                  >
                    {providers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">Model</label>
                  <input
                    list="ai-model-options"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder="auto — or type any model name"
                    className="w-full h-9 px-3 rounded-lg border border-gray-200 dark:border-[#444] text-sm bg-white dark:bg-[#1e1e1e] dark:text-[#e5e5e5] outline-none focus:border-[#6965db]"
                  />
                  <datalist id="ai-model-options">
                    <option value="auto">Auto (recommended)</option>
                    {models.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </datalist>
                  <p className="text-[11px] text-gray-400 mt-1">
                    Type any model name, or pick a suggestion. Leave as “auto” to let the server choose.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">
                    API key {editingId !== null && <span className="text-gray-400">(leave blank to keep)</span>}
                  </label>
                  <input
                    type="password"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="Paste your API key"
                    className="w-full h-9 px-3 rounded-lg border border-gray-200 text-sm outline-none focus:border-[#6965db]"
                  />
                  <p className="text-[11px] text-gray-400 mt-1">
                    Stored encrypted on the server. You can keep several keys and switch anytime.
                  </p>
                </div>

                {error && (
                  <div className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                    {error}
                  </div>
                )}
                {notice && (
                  <div className="text-xs text-green-700 bg-green-50 border border-green-100 rounded-lg px-3 py-2">
                    {notice}
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-1">
                  {editingId !== null && (
                    <button
                      onClick={resetForm}
                      className="h-9 px-3 rounded-lg text-sm text-[#1b1b1f] hover:bg-[#f1f0ff]"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    onClick={save}
                    disabled={saving}
                    className="h-9 px-4 rounded-lg text-sm bg-[#6965db] text-white hover:bg-[#5a56c7] disabled:opacity-50 flex items-center gap-2"
                  >
                    {saving ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                    {editingId !== null ? 'Update' : 'Save configuration'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
