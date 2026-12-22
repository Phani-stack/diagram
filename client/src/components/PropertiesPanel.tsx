import { Grid3x3, Copy, Trash2, ArrowUp, ArrowDown, Download, X, Bold, Italic, Underline, Strikethrough } from 'lucide-react'
import type { ReactNode } from 'react'
import { useAppStore } from '../store/useAppStore'
import { useSceneStore } from '../store/useSceneStore'
import { measureTextBox, FONT_FAMILIES } from '../core/elements'
import { addElbowArrowBranch } from '../core/branching'
import { clearDrawableCache } from '../render/roughCache'
import { exportToPng } from '../lib/export'
import { cloneElements } from '../core/clone'
import type { ArrowElement, ArrowHeadType, ExcalidrawDataElement } from '../core/types'

const STROKE_COLORS = ['#1e1e1e', '#e03131', '#2f9e44', '#1971c2', '#f08c00']
const BG_COLORS = ['transparent', '#ffffff', '#ffc9c9', '#b2f2bb', '#a5d8ff', '#ffec99']
const CANVAS_COLORS = ['#ffffff', '#f5f5f4', '#eef2ff', '#ecfdf5', '#fff7ed', '#fef2f2']
const HEADS: { key: 'none' | ArrowHeadType; label: string; title: string }[] = [
  { key: 'none', label: '—', title: 'None' },
  { key: 'arrow', label: '→', title: 'Arrow' },
  { key: 'solid-triangle', label: '▲', title: 'Inheritance (generalization)' },
  { key: 'hollow-triangle', label: '△', title: 'Realization (implements)' },
  { key: 'solid-diamond', label: '◆', title: 'Composition' },
  { key: 'hollow-diamond', label: '◇', title: 'Aggregation' },
]
const ROUTINGS: { key: 'straight' | 'elbow' | 'curved'; label: string; title: string }[] = [
  { key: 'straight', label: '╱', title: 'Straight' },
  { key: 'elbow', label: '⌐', title: 'Elbow (orthogonal)' },
  { key: 'curved', label: '⌒', title: 'Curved' },
]
const LINE_STYLES = [
  { key: 'solid', label: '──', title: 'Solid' },
  { key: 'dashed', label: '╌╌', title: 'Dashed (dependency)' },
  { key: 'dotted', label: '···', title: 'Dotted' },
] as const
const WIDTHS = [
  { value: 1, label: 'Thin' },
  { value: 2, label: 'Regular' },
  { value: 4, label: 'Bold' },
]
const FILLS = [
  { key: 'hachure', label: '╱╱', title: 'Hachure' },
  { key: 'cross-hatch', label: '✕', title: 'Cross-hatch' },
  { key: 'solid', label: '■', title: 'Solid' },
] as const
const SLOPPINESS = [
  { value: 0, label: '—', title: 'Architect' },
  { value: 1, label: '~', title: 'Artist' },
  { value: 2, label: '≈', title: 'Cartoonist' },
] as const
const FONT_SIZES = [
  { label: 'S', value: 16 },
  { label: 'M', value: 20 },
  { label: 'L', value: 28 },
  { label: 'XL', value: 36 },
]
const ALIGNMENTS = [
  { key: 'left', label: '⇤' },
  { key: 'center', label: '≡' },
  { key: 'right', label: '⇥' },
] as const

function Swatch({
  color,
  active,
  onClick,
  title,
}: {
  color: string
  active: boolean
  onClick: () => void
  title: string
}) {
  return (
    <button
      title={title}
      onClick={onClick}
      className={`w-7 h-7 rounded-md border ${
        active ? 'ring-2 ring-[#6965db] border-transparent' : 'border-gray-200 dark:border-[#444]'
      }`}
      style={
        color === 'transparent'
          ? {
              background:
                'linear-gradient(45deg, #fff 25%, #ff8080 25%, #ff8080 50%, #fff 50%, #fff 75%, #ff8080 75%) 0 0/10px 10px',
            }
          : { background: color }
      }
    />
  )
}

function SectionLabel({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex justify-between items-center mb-1.5">
      <span className="text-[11px] font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">{label}</span>
      {value && <span className="text-[11px] text-gray-400 dark:text-gray-500 lowercase">{value}</span>}
    </div>
  )
}

function OptionButton({
  active,
  onClick,
  title,
  children,
  className = '',
}: {
  active: boolean
  onClick: () => void
  title: string
  children: ReactNode
  className?: string
}) {
  return (
    <button
      title={title}
      onClick={onClick}
      className={`h-8 rounded-md text-xs flex items-center justify-center ${
        active
          ? 'bg-[#e0dfff] text-[#4a47b1] dark:bg-[#3a3a5c] dark:text-[#c9c7ff]'
          : 'text-[#1b1b1f] hover:bg-[#f1f0ff] dark:text-[#e5e5e5] dark:hover:bg-[#2a2a2a]'
      } ${className}`}
    >
      {children}
    </button>
  )
}

export default function PropertiesPanel({
  open = true,
  onClose,
}: {
  open?: boolean
  onClose?: () => void
}) {
  const selectedElementIds = useAppStore((s) => s.selectedElementIds)
  const activeTool = useAppStore((s) => s.activeTool)
  const gridEnabled = useAppStore((s) => s.gridEnabled)
  const viewBackgroundColor = useAppStore((s) => s.viewBackgroundColor)
  const setAppState = useAppStore((s) => s.setAppState)
  const elements = useSceneStore((s) => s.elements)
  const setElements = useSceneStore((s) => s.setElements)
  const pushHistory = useSceneStore((s) => s.pushHistory)

  if (!open) return null

  const selected: ExcalidrawDataElement[] = elements.filter(
    (el) => selectedElementIds[el.id] && !el.isDeleted
  )

  if (selected.length === 0) {
    return (
      <div className="absolute left-4 top-16 z-10 w-64 p-3 bg-white dark:bg-[#1e1e1e] rounded-xl shadow-[0_0_0_1px_rgba(0,0,0,0.04),0_4px_16px_rgba(0,0,0,0.12)] max-h-[calc(100vh-5rem)] overflow-y-auto max-md:fixed max-md:left-0 max-md:right-0 max-md:bottom-0 max-md:top-auto max-md:w-auto max-md:max-h-[55vh] max-md:overflow-y-auto max-md:rounded-t-2xl max-md:rounded-b-none max-md:p-4 max-md:z-20">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
            Canvas
          </span>
          {onClose && (
            <button
              onClick={onClose}
              title="Hide properties"
              className="w-6 h-6 flex items-center justify-center rounded text-gray-400 hover:bg-gray-100"
            >
              <X size={14} />
            </button>
          )}
        </div>
        <button
          onClick={() => setAppState({ gridEnabled: !gridEnabled })}
          className={`w-full h-9 px-3 rounded-lg text-sm flex items-center gap-2 mb-3 ${
            gridEnabled
              ? 'bg-[#e0dfff] text-[#4a47b1] dark:bg-[#3a3a5c] dark:text-[#c9c7ff]'
              : 'text-[#1b1b1f] hover:bg-[#f1f0ff] dark:text-[#e5e5e5] dark:hover:bg-[#2a2a2a]'
          }`}
        >
          <Grid3x3 size={16} strokeWidth={1.8} />
          Grid mode
        </button>
        <SectionLabel label="Canvas background" />
        <div className="flex gap-2 mb-3">
          {CANVAS_COLORS.map((c) => (
            <Swatch
              key={c}
              color={c}
              title={c}
              active={viewBackgroundColor === c}
              onClick={() => setAppState({ viewBackgroundColor: c })}
            />
          ))}
        </div>
        <SectionLabel label="Export" value="PNG · 3x" />
        <button
          onClick={() =>
            exportToPng(useSceneStore.getState().elements, {}, { scale: 3, background: '#ffffff' })
          }
          className="w-full h-9 px-3 rounded-lg text-sm flex items-center gap-2 text-[#1b1b1f] dark:text-[#e5e5e5] hover:bg-[#f1f0ff] dark:hover:bg-[#2a2a2a]"
        >
          <Download size={16} strokeWidth={1.8} />
          Download page
        </button>
      </div>
    )
  }

  const first = selected[0]
  const strokeHex = first.strokeColor
  const bgHex = first.backgroundColor === 'transparent' ? 'transparent' : first.backgroundColor
  const strokeStyle = first.strokeStyle ?? 'solid'
  const strokeWidth = first.strokeWidth ?? 2
  const fillStyle = first.fillStyle ?? 'hachure'
  const roughness = first.roughness ?? 1
  const opacity = first.opacity ?? 100
  const arrowSelected = selected.find((el) => el.type === 'arrow')
  const selectedArrows = selected.filter((el): el is ArrowElement => el.type === 'arrow')
  const selectedBranchGroupId =
    selectedArrows.length > 0 &&
    selectedArrows[0].branchGroupId &&
    selectedArrows.every((el) => el.branchGroupId === selectedArrows[0].branchGroupId)
      ? selectedArrows[0].branchGroupId
      : undefined
  const branchArrows = selectedArrows[0]
    ? elements.filter(
        (el): el is ArrowElement =>
          el.type === 'arrow' &&
          !el.isDeleted &&
          (selectedBranchGroupId
            ? el.branchGroupId === selectedBranchGroupId
            : el.id === selectedArrows[0].id)
      )
    : []
  const canManageBranches =
    selected.length === selectedArrows.length &&
    selectedArrows.length > 0 &&
    (selectedArrows.length === 1 || !!selectedBranchGroupId)
  const lineSelected = selected.find((el) => el.type === 'arrow' || el.type === 'line')
  const currentRouting =
    (lineSelected as { routing?: 'straight' | 'elbow' | 'curved' } | undefined)?.routing ??
    'straight'
  const textSelected = selected.find((el) => el.type === 'text')
  const has = (t: string) => selected.some((el) => el.type === t)
  const roughClosed = has('rectangle') || has('diamond') || has('ellipse')
  const fillable = roughClosed || has('class')
  const roughAny = roughClosed || has('line') || has('arrow') || has('freedraw')
  const nonText = selected.some((el) => el.type !== 'text')
  const showArrowSection = activeTool === 'arrow' || arrowSelected !== undefined
  const currentHead =
    (arrowSelected as { endArrowhead?: ArrowHeadType | null } | undefined)?.endArrowhead ??
    arrowSelected?.arrowHead ??
    'none'
  const currentStartHead =
    (arrowSelected as { startArrowhead?: ArrowHeadType | null } | undefined)?.startArrowhead ??
    'none'

  const isFillable = (el: ExcalidrawDataElement) =>
    el.type === 'rectangle' || el.type === 'diamond' || el.type === 'ellipse' || el.type === 'class'
  const isRoughClosed = (el: ExcalidrawDataElement) =>
    el.type === 'rectangle' || el.type === 'diamond' || el.type === 'ellipse'
  const isRoughAny = (el: ExcalidrawDataElement) =>
    el.type === 'rectangle' ||
    el.type === 'diamond' ||
    el.type === 'ellipse' ||
    el.type === 'line' ||
    el.type === 'arrow' ||
    el.type === 'freedraw'
  const isNonText = (el: ExcalidrawDataElement) => el.type !== 'text'

  const apply = (
    patch: Record<string, unknown>,
    withHistory = true,
    filter?: (el: ExcalidrawDataElement) => boolean
  ) => {
    const targets = selected.filter((el) => (filter ? filter(el) : true))
    const ids = targets.map((el) => el.id)
    if (ids.length === 0) return
    if (withHistory) pushHistory()
    clearDrawableCache()
    setElements(
      useSceneStore
        .getState()
        .elements.map((el) =>
          ids.includes(el.id)
            ? ({ ...el, ...patch, version: el.version + 1, updated: Date.now() } as typeof el)
            : el
        )
    )
  }

  const applyArrowHead = (head: 'none' | ArrowHeadType) => {
    const arrows = selected.filter((el) => el.type === 'arrow')
    if (arrows.length === 0) return
    pushHistory()
    const ids = arrows.map((el) => el.id)
    setElements(
      useSceneStore
        .getState()
        .elements.map((el) =>
          ids.includes(el.id)
            ? ({
                ...el,
                arrowHead: head === 'none' ? undefined : head,
                endArrowhead: head === 'none' ? null : head,
                version: el.version + 1,
                updated: Date.now(),
              } as typeof el)
            : el
        )
    )
  }

  const applyStartArrowHead = (head: 'none' | ArrowHeadType) => {
    const arrows = selected.filter((el) => el.type === 'arrow')
    if (arrows.length === 0) return
    pushHistory()
    const ids = arrows.map((el) => el.id)
    setElements(
      useSceneStore
        .getState()
        .elements.map((el) =>
          ids.includes(el.id)
            ? ({
                ...el,
                startArrowhead: head === 'none' ? null : head,
                version: el.version + 1,
                updated: Date.now(),
              } as typeof el)
            : el
        )
    )
  }

  const addBranch = () => {
    if (!canManageBranches || branchArrows.length === 0) return
    const result = addElbowArrowBranch(branchArrows)
    const updates = new Map(result.branches.map((branch) => [branch.id, branch]))
    pushHistory()
    setElements([
      ...useSceneStore
        .getState()
        .elements.map((el) => (updates.has(el.id) ? updates.get(el.id)! : el)),
      result.addedBranch,
    ])
    const selectedIds: Record<string, true> = {}
    ;[...result.branches, result.addedBranch].forEach((branch) => {
      selectedIds[branch.id] = true
    })
    setAppState({ selectedElementIds: selectedIds })
  }

  const removeBranch = () => {
    if (!selectedBranchGroupId || branchArrows.length <= 1) return
    const removedId = branchArrows[branchArrows.length - 1].id
    const remaining = branchArrows
      .filter((branch) => branch.id !== removedId)
      .map((branch) => {
        if (branchArrows.length > 2) return branch
        const unbranched = { ...branch }
        delete unbranched.branchGroupId
        return unbranched
      })
    const updates = new Map(remaining.map((branch) => [branch.id, branch]))
    pushHistory()
    setElements(
      useSceneStore
        .getState()
        .elements.filter((el) => el.id !== removedId)
        .map((el) => (updates.has(el.id) ? updates.get(el.id)! : el))
    )
    const selectedIds: Record<string, true> = {}
    remaining.forEach((branch) => {
      selectedIds[branch.id] = true
    })
    setAppState({ selectedElementIds: selectedIds })
  }

  const applyTextStyle = (field: 'bold' | 'italic' | 'underline' | 'strike') => {
    const texts = selected.filter((el) => el.type === 'text')
    if (texts.length === 0) return
    pushHistory()
    const ids = texts.map((el) => el.id)
    setElements(
      useSceneStore
        .getState()
        .elements.map((el) => {
          if (!ids.includes(el.id) || el.type !== 'text') return el
          const t = el as typeof el & {
            bold?: boolean
            italic?: boolean
            underline?: boolean
            strike?: boolean
          }
          return {
            ...el,
            [field]: !t[field],
            version: el.version + 1,
            updated: Date.now(),
          }
        })
    )
  }

  const applyRouting = (routing: 'straight' | 'elbow' | 'curved') => {
    const lines = selected.filter((el) => el.type === 'arrow' || el.type === 'line')
    if (lines.length === 0) return
    pushHistory()
    const ids = lines.map((el) => el.id)
    setElements(
      useSceneStore
        .getState()
        .elements.map((el) =>
          ids.includes(el.id)
            ? ({ ...el, routing, version: el.version + 1, updated: Date.now() } as typeof el)
            : el
        )
    )
  }

  const applyTextSize = (size: number) => {
    const texts = selected.filter((el) => el.type === 'text')
    if (texts.length === 0) return
    pushHistory()
    const ids = texts.map((el) => el.id)
    setElements(
      useSceneStore
        .getState()
        .elements.map((el) => {
          if (!ids.includes(el.id) || el.type !== 'text') return el
          const box = measureTextBox(el.text, size)
          return {
            ...el,
            fontSize: size,
            width: box.width,
            height: box.height,
            version: el.version + 1,
            updated: Date.now(),
          }
        })
    )
  }

  const applyFontFamily = (family: string) => {
    const texts = selected.filter((el) => el.type === 'text')
    if (texts.length === 0) return
    pushHistory()
    const ids = texts.map((el) => el.id)
    setElements(
      useSceneStore
        .getState()
        .elements.map((el) => {
          if (!ids.includes(el.id) || el.type !== 'text') return el
          const box = measureTextBox(el.text, el.fontSize ?? 20, family)
          return {
            ...el,
            fontFamily: family,
            width: box.width,
            height: box.height,
            version: el.version + 1,
            updated: Date.now(),
          }
        })
    )
  }

  const duplicateSelected = () => {
    if (selected.length === 0) return
    pushHistory()
    const clones = cloneElements(selected, 10, 10)
    setElements([...useSceneStore.getState().elements, ...clones])
    const selMap: Record<string, true> = {}
    clones.forEach((c) => {
      selMap[c.id] = true
    })
    setAppState({ selectedElementIds: selMap })
  }

  const deleteSelected = () => {
    if (selected.length === 0) return
    pushHistory()
    const ids = selected.map((el) => el.id)
    setElements(
      useSceneStore
        .getState()
        .elements.map((el) =>
          ids.includes(el.id)
            ? ({ ...el, isDeleted: true, version: el.version + 1, updated: Date.now() } as typeof el)
            : el
        )
    )
    setAppState({ selectedElementIds: {} })
  }

  const bringToFront = () => {
    if (selected.length === 0) return
    pushHistory()
    const ids = new Set(selected.map((el) => el.id))
    const fresh = useSceneStore.getState().elements
    const moved = fresh.filter((el) => ids.has(el.id) && !el.isDeleted)
    const rest = fresh.filter((el) => !(ids.has(el.id) && !el.isDeleted))
    setElements([...rest, ...moved])
  }

  const sendToBack = () => {
    if (selected.length === 0) return
    pushHistory()
    const ids = new Set(selected.map((el) => el.id))
    const fresh = useSceneStore.getState().elements
    const moved = fresh.filter((el) => ids.has(el.id) && !el.isDeleted)
    const rest = fresh.filter((el) => !(ids.has(el.id) && !el.isDeleted))
    setElements([...moved, ...rest])
  }

  const downloadImage = (background: string) => {
    if (selected.length === 0) return
    exportToPng(useSceneStore.getState().elements, selectedElementIds, {
      scale: 3,
      background,
    })
  }

  return (
    <div className="absolute left-4 top-16 z-10 w-64 p-3 bg-white dark:bg-[#1e1e1e] rounded-xl shadow-[0_0_0_1px_rgba(0,0,0,0.04),0_4px_16px_rgba(0,0,0,0.12)]">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
          Shape <span className="text-gray-400 dark:text-gray-500 normal-case">· {selected.length} selected</span>
        </span>
        {onClose && (
          <button
            onClick={onClose}
            title="Hide properties"
            className="w-6 h-6 flex items-center justify-center rounded text-gray-400 hover:bg-gray-100"
          >
            <X size={14} />
          </button>
        )}
      </div>

      <SectionLabel label="Stroke" value={strokeHex} />
      <div className="flex gap-2 mb-3">
        {STROKE_COLORS.map((c) => (
          <Swatch
            key={c}
            color={c}
            title={c}
            active={strokeHex === c}
            onClick={() => apply({ strokeColor: c })}
          />
        ))}
      </div>

      {fillable && (
        <>
          <SectionLabel label="Background" value={bgHex} />
          <div className="flex gap-2 mb-3">
            {BG_COLORS.map((c) => (
              <Swatch
                key={c}
                color={c}
                title={c}
                active={bgHex === c}
                onClick={() => apply({ backgroundColor: c }, true, isFillable)}
              />
            ))}
          </div>
        </>
      )}

      {roughClosed && (
        <>
          <SectionLabel label="Fill style" />
          <div className="flex gap-1 mb-3">
            {FILLS.map((f) => (
              <OptionButton
                key={f.key}
                title={f.title}
                active={fillStyle === f.key}
                onClick={() => apply({ fillStyle: f.key }, true, isRoughClosed)}
                className="flex-1"
              >
                {f.label}
              </OptionButton>
            ))}
          </div>
        </>
      )}

      {nonText && (
        <>
          <SectionLabel label="Stroke width" />
          <div className="flex gap-1 mb-3">
            {WIDTHS.map((w) => (
              <OptionButton
                key={w.value}
                title={w.label}
                active={strokeWidth === w.value}
                onClick={() => apply({ strokeWidth: w.value }, true, isNonText)}
                className="flex-1"
              >
                {w.label}
              </OptionButton>
            ))}
          </div>
        </>
      )}

      {roughClosed && (
        <>
          <SectionLabel label="Sloppiness" />
          <div className="flex gap-1 mb-3">
            {SLOPPINESS.map((s) => (
              <OptionButton
                key={s.value}
                title={s.title}
                active={roughness === s.value}
                onClick={() => apply({ roughness: s.value }, true, isRoughClosed)}
                className="flex-1"
              >
                {s.label}
              </OptionButton>
            ))}
          </div>
        </>
      )}

      {roughAny && (
        <>
          <SectionLabel label="Stroke style" />
          <div className="flex gap-1 mb-3">
            {LINE_STYLES.map((ls) => (
              <OptionButton
                key={ls.key}
                title={ls.title}
                active={strokeStyle === ls.key}
                onClick={() => apply({ strokeStyle: ls.key }, true, isRoughAny)}
                className="flex-1"
              >
                {ls.label}
              </OptionButton>
            ))}
          </div>
        </>
      )}

      {lineSelected && !selectedBranchGroupId && (
        <>
          <SectionLabel label="Routing" />
          <div className="flex gap-1 mb-3">
            {ROUTINGS.map((r) => (
              <OptionButton
                key={r.key}
                title={r.title}
                active={currentRouting === r.key}
                onClick={() => applyRouting(r.key)}
                className="flex-1"
              >
                {r.label}
              </OptionButton>
            ))}
          </div>
        </>
      )}

      {showArrowSection && (
        <>
          <SectionLabel label="Arrowhead (end)" />
          <div className="flex gap-1 mb-3">
            {HEADS.map((h) => (
              <OptionButton
                key={h.key}
                title={h.title}
                active={currentHead === h.key}
                onClick={() => applyArrowHead(h.key)}
                className="flex-1"
              >
                {h.label}
              </OptionButton>
            ))}
          </div>
          {canManageBranches && (
            <>
              <SectionLabel label="Branched elbow" value={`${branchArrows.length} branches`} />
              <div className="flex gap-1 mb-2">
                <OptionButton
                  title="Add an elbow branch from the same source"
                  active={false}
                  onClick={addBranch}
                  className="flex-1"
                >
                  Add branch
                </OptionButton>
                {selectedBranchGroupId && branchArrows.length > 1 && (
                  <OptionButton
                    title="Remove the last branch"
                    active={false}
                    onClick={removeBranch}
                    className="flex-1 hover:!bg-red-50 hover:!text-red-600"
                  >
                    Remove branch
                  </OptionButton>
                )}
              </div>
              <p className="mb-3 text-[11px] text-gray-400 dark:text-gray-500">
                Drag a bend handle on the canvas to adjust each route.
              </p>
            </>
          )}
          <SectionLabel label="Arrowhead (start)" />
          <div className="flex gap-1 mb-3">
            {HEADS.map((h) => (
              <OptionButton
                key={h.key}
                title={h.title}
                active={currentStartHead === h.key}
                onClick={() => applyStartArrowHead(h.key)}
                className="flex-1"
              >
                {h.label}
              </OptionButton>
            ))}
          </div>
        </>
      )}

      {textSelected && (
        <>
          <SectionLabel label="Font" value={textSelected.fontFamily} />
          <select
            value={textSelected.fontFamily}
            onChange={(e) => applyFontFamily(e.target.value)}
            className="w-full h-8 mb-3 px-2 rounded-md border border-gray-200 dark:border-[#444] text-sm bg-white dark:bg-[#1e1e1e] dark:text-[#e5e5e5] outline-none focus:border-[#6965db]"
            style={{ fontFamily: textSelected.fontFamily }}
          >
            {FONT_FAMILIES.map((f) => (
              <option key={f.label} value={f.label} style={{ fontFamily: f.value }}>
                {f.label}
              </option>
            ))}
          </select>
          <SectionLabel label="Font size" />
          <div className="flex gap-1 mb-3">
            {FONT_SIZES.map((s) => (
              <OptionButton
                key={s.value}
                title={`${s.value}px`}
                active={textSelected.fontSize === s.value}
                onClick={() => applyTextSize(s.value)}
                className="flex-1"
              >
                {s.label}
              </OptionButton>
            ))}
          </div>
          <SectionLabel label="Alignment" />
          <div className="flex gap-1 mb-3">
            {ALIGNMENTS.map((a) => (
              <OptionButton
                key={a.key}
                title={a.key}
                active={textSelected.textAlign === a.key}
                onClick={() => apply({ textAlign: a.key })}
                className="flex-1"
              >
                {a.label}
              </OptionButton>
            ))}
          </div>
          <SectionLabel label="Style" />
          <div className="flex gap-1 mb-3">
            <OptionButton
              title="Bold"
              active={!!(textSelected as { bold?: boolean }).bold}
              onClick={() => applyTextStyle('bold')}
              className="flex-1"
            >
              <Bold size={14} />
            </OptionButton>
            <OptionButton
              title="Italic"
              active={!!(textSelected as { italic?: boolean }).italic}
              onClick={() => applyTextStyle('italic')}
              className="flex-1"
            >
              <Italic size={14} />
            </OptionButton>
            <OptionButton
              title="Underline"
              active={!!(textSelected as { underline?: boolean }).underline}
              onClick={() => applyTextStyle('underline')}
              className="flex-1"
            >
              <Underline size={14} />
            </OptionButton>
            <OptionButton
              title="Strikethrough"
              active={!!(textSelected as { strike?: boolean }).strike}
              onClick={() => applyTextStyle('strike')}
              className="flex-1"
            >
              <Strikethrough size={14} />
            </OptionButton>
          </div>
        </>
      )}

      <SectionLabel label="Opacity" value={`${opacity}%`} />
      <input
        type="range"
        min={10}
        max={100}
        step={10}
        value={opacity}
        onMouseDown={() => pushHistory()}
        onChange={(e) => apply({ opacity: Number(e.target.value) }, false)}
        className="w-full mb-3 accent-[#6965db]"
      />

      <SectionLabel label="Export" value="PNG · 3x" />
      <div className="flex gap-1 mb-3">
        <OptionButton
          title="Download high-quality PNG with white background"
          active={false}
          onClick={() => downloadImage('#ffffff')}
          className="flex-1 gap-1"
        >
          <Download size={14} strokeWidth={1.8} />
          <span>PNG</span>
        </OptionButton>
        <OptionButton
          title="Download high-quality PNG with transparent background"
          active={false}
          onClick={() => downloadImage('transparent')}
          className="flex-1 gap-1"
        >
          <Download size={14} strokeWidth={1.8} />
          <span>No BG</span>
        </OptionButton>
      </div>

      <SectionLabel label="Layers" />
      <div className="flex gap-1 mb-3">
        <OptionButton title="Bring to front" active={false} onClick={bringToFront} className="flex-1">
          <ArrowUp size={14} strokeWidth={1.8} />
        </OptionButton>
        <OptionButton title="Send to back" active={false} onClick={sendToBack} className="flex-1">
          <ArrowDown size={14} strokeWidth={1.8} />
        </OptionButton>
      </div>

      <div className="flex gap-1 pt-2 border-t border-gray-100 dark:border-[#333]">
        <OptionButton
          title="Duplicate — Ctrl+D"
          active={false}
          onClick={duplicateSelected}
          className="flex-1"
        >
          <Copy size={14} strokeWidth={1.8} />
        </OptionButton>
        <OptionButton
          title="Delete — Del"
          active={false}
          onClick={deleteSelected}
          className="flex-1 hover:!bg-red-50 hover:!text-red-600"
        >
          <Trash2 size={14} strokeWidth={1.8} />
        </OptionButton>
      </div>
    </div>
  )
}
