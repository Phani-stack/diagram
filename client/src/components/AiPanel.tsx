import { useEffect, useRef, useState } from 'react'
import { Bot, Loader2, Send, Settings, Sparkles, X } from 'lucide-react'
import { generateDiagram } from '../lib/ai'
import { buildAiResult } from '../lib/uml'
import { executeAiActions } from '../lib/actions'
import { api } from '../lib/api'
import { useSceneStore } from '../store/useSceneStore'
import { useAppStore } from '../store/useAppStore'
import { createText, measureTextBox } from '../core/elements'
import type { ExcalidrawDataElement } from '../core/types'

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  options?: string[]
}

const DEFAULT_MESSAGES: ChatMessage[] = [
  {
    role: 'assistant',
    content:
      'Describe a diagram to draw, or ask me to delete things — I will always confirm before deleting anything.',
  },
]

const fmtNum = (n: number): string => (Number.isInteger(n) ? String(n) : n.toFixed(1))

function elementLine(el: ExcalidrawDataElement): string {
  const base = `[id: ${el.id}] ${el.type}`
  const pos = `at (${fmtNum(el.x)},${fmtNum(el.y)})`
  const style: string[] = []
  if (el.strokeColor) style.push(`stroke ${el.strokeColor}`)
  if (el.backgroundColor && el.backgroundColor !== 'transparent') style.push(`fill ${el.backgroundColor}`)
  if (el.strokeWidth) style.push(`strokeWidth ${el.strokeWidth}`)
  if (el.strokeStyle && el.strokeStyle !== 'solid') style.push(`strokeStyle ${el.strokeStyle}`)
  if (el.fillStyle && el.fillStyle !== 'solid') style.push(`fillStyle ${el.fillStyle}`)
  if (el.roughness !== undefined && el.roughness !== 1) style.push(`roughness ${el.roughness}`)
  if (el.opacity !== undefined && el.opacity !== 100) style.push(`opacity ${el.opacity}`)
  if (el.angle) style.push(`angle ${Math.round((el.angle * 180) / Math.PI)}deg`)
  if (el.locked) style.push('locked')
  if (el.groupIds && el.groupIds.length) style.push(`group ${el.groupIds.join(',')}`)
  const styleStr = style.length ? `, ${style.join(', ')}` : ''

  if (el.type === 'class') {
    const c = el as ExcalidrawDataElement & {
      title: string
      attributes: string
      methods: string
      stereotype?: string
    }
    const stereo = c.stereotype ? ` stereotype ${c.stereotype}` : ''
    return `${base} "${c.title}"${stereo} ${pos} size ${fmtNum(el.width)}x${fmtNum(el.height)}${styleStr}; attributes: ${c.attributes.split('\n').join(' | ')}; methods: ${c.methods.split('\n').join(' | ')}`
  }
  if (el.type === 'text') {
    const t = el as ExcalidrawDataElement & { text: string; fontSize?: number; textAlign?: string }
    return `${base} "${t.text.replace(/\n/g, ' / ')}" ${pos} size ${fmtNum(el.width)}x${fmtNum(el.height)}, fontSize ${t.fontSize ?? 20}, align ${t.textAlign ?? 'left'}${styleStr}`
  }
  if (el.type === 'line' || el.type === 'arrow' || el.type === 'freedraw') {
    const pts = (el as { points?: { x: number; y: number }[] }).points ?? []
    const ptsStr = pts
      .slice(0, 8)
      .map((p) => `(${fmtNum(p.x)},${fmtNum(p.y)})`)
      .join(' ')
    const head = (el as { arrowHead?: string }).arrowHead
    const headStr = head ? `, arrowHead ${head}` : ''
    return `${base} ${pos} points ${ptsStr}${headStr}${styleStr}`
  }
  return `${base} ${pos} size ${fmtNum(el.width)}x${fmtNum(el.height)}${styleStr}`
}

function canvasSummary(): string {
  const els = useSceneStore.getState().elements.filter((e: ExcalidrawDataElement) => !e.isDeleted)
  const app = useAppStore.getState()
  const canvasEl = document.querySelector('canvas')
  const rect = canvasEl?.getBoundingClientRect()
  const viewW = rect?.width ?? window.innerWidth
  const viewH = rect?.height ?? window.innerHeight
  const x0 = -app.scrollX / app.zoom
  const y0 = -app.scrollY / app.zoom
  const x1 = (viewW - app.scrollX) / app.zoom
  const y1 = (viewH - app.scrollY) / app.zoom
  const header = [
    `Viewport (visible scene area): x ${Math.round(x0)}..${Math.round(x1)}, y ${Math.round(y0)}..${Math.round(y1)}. Place new elements inside this area.`,
    `Canvas background: ${app.viewBackgroundColor}. Grid: ${app.gridEnabled ? 'on' : 'off'}. Zoom: ${app.zoom}.`,
  ]
  if (els.length === 0) return [...header, 'The current page is empty.'].join('\n')
  const lines = [...header, `Elements (${els.length}):`]
  for (const el of els) lines.push(`- ${elementLine(el)}`)
  lines.push('Target elements by their exact id (preferred) or name. Never invent ids or names.')
  return lines.join('\n')
}

export default function AiPanel({
  open,
  onClose,
  width,
  onWidthChange,
  onOpenSettings,
  isMobile = false,
}: {
  open: boolean
  onClose: () => void
  width: number
  onWidthChange: (w: number) => void
  onOpenSettings: () => void
  isMobile?: boolean
}) {
  const [messages, setMessages] = useState<ChatMessage[]>(DEFAULT_MESSAGES)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [activeModel, setActiveModel] = useState('')
  const draggingRef = useRef(false)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    api
      .getSettings()
      .then((s) => setActiveModel(`${s.provider} · ${s.model || 'auto'}`))
      .catch(() => setActiveModel(''))
  }, [open])

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, busy, open])

  const send = async (rawText?: string) => {
    const text = (rawText ?? input).trim()
    if (!text || busy) return
    if (!rawText) setInput('')
    const history = messages
    setMessages((m) => [...m, { role: 'user', content: text }])
    setBusy(true)
    try {
      const spec = await generateDiagram(text, history, canvasSummary())

      if (spec.kind === 'question') {
        setMessages((m) => [
          ...m,
          { role: 'assistant', content: spec.question, options: spec.options ?? [] },
        ])
        return
      }

      if (spec.kind === 'answer') {
        if (spec.onBoard) {
          const app = useAppStore.getState()
          const canvasEl = document.querySelector('canvas')
          const rect = canvasEl?.getBoundingClientRect()
          const viewW = rect?.width ?? window.innerWidth
          const viewH = rect?.height ?? window.innerHeight
          const centerX = (viewW / 2 - app.scrollX) / app.zoom
          const centerY = (viewH / 2 - app.scrollY) / app.zoom
          const box = measureTextBox(spec.text, 20)
          const el = {
            ...createText(centerX - box.width / 2, centerY - box.height / 2, spec.text, {
              strokeColor: '#1e1e1e',
              fontSize: 20,
            }),
            width: box.width,
            height: box.height,
          }
          const { pushHistory, setElements } = useSceneStore.getState()
          pushHistory()
          setElements([...useSceneStore.getState().elements, el])
          useAppStore.getState().setAppState({ selectedElementIds: { [el.id]: true } })
          setMessages((m) => [
            ...m,
            { role: 'assistant', content: 'Added the answer to the board. Ctrl+Z to undo.' },
          ])
        } else {
          setMessages((m) => [...m, { role: 'assistant', content: spec.text }])
        }
        return
      }

      if (spec.kind === 'action') {
        const app = useAppStore.getState()
        const canvasEl = document.querySelector('canvas')
        const rect = canvasEl?.getBoundingClientRect()
        const viewW = rect?.width ?? window.innerWidth
        const viewH = rect?.height ?? window.innerHeight
        const centerX = (viewW / 2 - app.scrollX) / app.zoom
        const centerY = (viewH / 2 - app.scrollY) / app.zoom
        const viewport = {
          x: centerX - viewW / (2 * app.zoom),
          y: centerY - viewH / (2 * app.zoom),
          width: viewW / app.zoom,
          height: viewH / app.zoom,
        }
        const result = executeAiActions(
          spec.actions,
          useSceneStore.getState().elements,
          app.selectedElementIds,
          centerX,
          centerY,
          viewport
        )
        const changed = result.created + result.deleted + result.updated
        const hasAppState = Object.keys(result.appState).length > 0
        if (changed === 0 && !hasAppState) {
          setMessages((m) => [
            ...m,
            {
              role: 'assistant',
              content:
                'I could not find anything matching that on this page. Use the exact name shown in the canvas state, or ask me "what is on this page?" and I will list it.',
            },
          ])
          return
        }
        const { pushHistory, setElements } = useSceneStore.getState()
        pushHistory()
        setElements(result.next)
        if (hasAppState) useAppStore.getState().setAppState(result.appState)
        const parts: string[] = []
        if (result.created > 0) parts.push(`created ${result.created} item${result.created === 1 ? '' : 's'}`)
        if (result.updated > 0) parts.push(`updated ${result.updated} item${result.updated === 1 ? '' : 's'}`)
        if (result.deleted > 0) parts.push(`deleted ${result.deleted} item${result.deleted === 1 ? '' : 's'}`)
        if (parts.length === 0 && hasAppState) parts.push('updated the canvas')
        setMessages((m) => [
          ...m,
          {
            role: 'assistant',
            content: `${spec.summary ? `${spec.summary} ` : ''}(${parts.join(', ')}). Ctrl+Z to undo.`,
          },
        ])
        return
      }

      const app = useAppStore.getState()
      const canvasEl = document.querySelector('canvas')
      const rect = canvasEl?.getBoundingClientRect()
      const viewW = rect?.width ?? window.innerWidth
      const viewH = rect?.height ?? window.innerHeight
      // Scene coords of the visible viewport center.
      const centerX = (viewW / 2 - app.scrollX) / app.zoom
      const centerY = (viewH / 2 - app.scrollY) / app.zoom
      const els = buildAiResult(spec, centerX - 240, centerY - 200)
      const { pushHistory, setElements } = useSceneStore.getState()
      pushHistory()
      setElements([...useSceneStore.getState().elements, ...els])
      if (spec.viewBackgroundColor) {
        useAppStore.getState().setAppState({ viewBackgroundColor: spec.viewBackgroundColor })
      }
      // Select the inserted content and center the view on it so it is always visible.
      if (els.length > 0) {
        let minX = Infinity
        let minY = Infinity
        let maxX = -Infinity
        let maxY = -Infinity
        for (const el of els) {
          minX = Math.min(minX, el.x)
          minY = Math.min(minY, el.y)
          maxX = Math.max(maxX, el.x + (el.width || 0))
          maxY = Math.max(maxY, el.y + (el.height || 0))
        }
        const selMap: Record<string, true> = {}
        for (const el of els) selMap[el.id] = true
        const app2 = useAppStore.getState()
        useAppStore.getState().setAppState({
          selectedElementIds: selMap,
          scrollX: viewW / 2 - ((minX + maxX) / 2) * app2.zoom,
          scrollY: viewH / 2 - ((minY + maxY) / 2) * app2.zoom,
        })
      }
      if (spec.kind === 'sketch') {
        const count = spec.shapes.length
        setMessages((m) => [
          ...m,
          {
            role: 'assistant',
            content: `Done — drew ${count} shape${count === 1 ? '' : 's'} on this page. Ctrl+Z to undo.`,
          },
        ])
      } else {
        const n = spec.classes.length
        const r = spec.relations?.length ?? 0
        setMessages((m) => [
          ...m,
          {
            role: 'assistant',
            content: `Done — added ${n} class${n === 1 ? '' : 'es'} and ${r} relation${r === 1 ? '' : 's'} to this page. Ctrl+Z to undo.`,
          },
        ])
      }
    } catch (err) {
      setMessages((m) => [
        ...m,
        {
          role: 'assistant',
          content: `Sorry, that failed: ${err instanceof Error ? err.message : 'unknown error'}`,
        },
      ])
    } finally {
      setBusy(false)
    }
  }

  const answerOption = (option: string) => {
    if (busy) return
    if (/cancel/i.test(option)) {
      setMessages((m) => [
        ...m.map((msg) => ({ ...msg, options: undefined })),
        { role: 'user', content: option },
        { role: 'assistant', content: 'Okay, I changed nothing.' },
      ])
      return
    }
    setMessages((m) => m.map((msg) => ({ ...msg, options: undefined })))
    send(option)
  }

  return (
    <div
      className={`absolute right-0 top-0 h-full bg-white dark:bg-[#1e1e1e] border-l border-gray-200 dark:border-[#333] shadow-[-8px_0_24px_rgba(0,0,0,0.06)] flex flex-col z-30 transition-transform duration-200 ${
        open ? 'translate-x-0' : 'translate-x-full'
      }`}
      style={{ width: isMobile ? '100%' : width }}
    >
      {!isMobile && (
        <div
          title="Drag to resize"
          className="absolute left-0 top-0 h-full w-1.5 cursor-ew-resize hover:bg-[#6965db]/40"
          onPointerDown={(e) => {
            draggingRef.current = true
            ;(e.target as Element).setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return
            onWidthChange(Math.min(640, Math.max(300, window.innerWidth - e.clientX)))
          }}
          onPointerUp={() => {
            draggingRef.current = false
          }}
        />
      )}
      <div className="flex items-center justify-between px-3 h-10 border-b border-gray-100 dark:border-[#333] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Bot size={16} className="text-[#6965db] shrink-0" />
          <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 dark:text-gray-500 shrink-0">
            AI
          </span>
          <button
            title="Change provider / model"
            onClick={onOpenSettings}
            className="flex items-center gap-1 min-w-0 px-1.5 h-6 rounded-md text-[11px] text-gray-500 dark:text-gray-400 dark:text-gray-500 hover:bg-[#f1f0ff] dark:hover:bg-[#2a2a2a] hover:text-[#4a47b1] dark:hover:text-[#c9c7ff]"
          >
            <Settings size={11} className="shrink-0" />
            <span className="truncate max-w-[150px]">{activeModel || 'Configure model'}</span>
          </button>
        </div>
        <button
          title="Close"
          onClick={onClose}
          className="w-6 h-6 flex items-center justify-center rounded text-[#1b1b1f] dark:text-[#e5e5e5] hover:bg-[#f1f0ff] dark:hover:bg-[#2a2a2a] shrink-0"
        >
          <X size={14} />
        </button>
      </div>

      <div
        ref={listRef}
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3 space-y-2 select-text"
      >
        {messages.map((m, i) => (
          <div key={i} className="space-y-1">
            <div className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] px-3.5 py-2.5 rounded-xl text-base leading-relaxed whitespace-pre-wrap break-words ${
                  m.role === 'user'
                    ? 'bg-[#6965db] text-white rounded-br-sm'
                    : 'bg-[#f1f0ff] dark:bg-[#2a2a2a] text-[#1b1b1f] dark:text-[#e5e5e5] rounded-bl-sm'
                }`}
              >
                {m.content}
              </div>
            </div>
            {m.options && m.options.length > 0 && (
              <div className="flex flex-wrap gap-1 pl-1">
                {m.options.map((opt) => (
                  <button
                    key={opt}
                    onClick={() => answerOption(opt)}
                    disabled={busy}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#1e1e1e] border border-[#6965db] text-[#4a47b1] dark:text-[#c9c7ff] text-xs hover:bg-[#e0dfff] disabled:opacity-50"
                  >
                    {opt}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        {busy && (
          <div className="flex justify-start">
            <div className="bg-[#f1f0ff] dark:bg-[#2a2a2a] text-[#1b1b1f] dark:text-[#e5e5e5] px-3.5 py-2.5 rounded-xl rounded-bl-sm text-base flex items-center gap-1.5">
              <Loader2 size={14} className="animate-spin" />
              Thinking…
            </div>
          </div>
        )}
      </div>

      <div className="p-3 border-t border-gray-100 dark:border-[#333] shrink-0">
        <div className="flex items-end gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                send()
              }
            }}
            placeholder="Draw, ask, or request deletions…"
            rows={3}
            className="flex-1 resize-none text-base leading-relaxed px-3 py-2.5 rounded-lg border border-gray-200 dark:border-[#444] dark:bg-[#1e1e1e] dark:text-[#e5e5e5] outline-none focus:border-[#6965db]"
          />
          <button
            title="Send"
            onClick={() => send()}
            disabled={busy || !input.trim()}
            className="w-11 h-11 shrink-0 flex items-center justify-center rounded-lg bg-[#6965db] text-white hover:bg-[#5a56c7] disabled:opacity-40"
          >
            {busy ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
          </button>
        </div>
        <div className="flex items-center gap-1 mt-1.5 text-[10px] text-gray-400 dark:text-gray-500">
          <Sparkles size={10} />
          Powered by Groq — Enter to send, Shift+Enter for a new line
        </div>
      </div>
    </div>
  )
}
