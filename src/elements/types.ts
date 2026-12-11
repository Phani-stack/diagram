export type BoundElement = { elementId: string; focus: number; gap: number }
export type AppData = { elements: ExcalidrawDataElement[]; appState: AppInstanceState; files: { id: string; name: string; canvasData: ExcalidrawDataElement[] }[] }
export type ExcalidrawDataElement = {
  id: string
  type: 'rectangle' | 'diamond' | 'ellipse' | 'arrow' | 'line' | 'freedraw' | 'text' | 'image' | 'frame'
  x: number; y: number; width: number; height: number; angle: number
  strokeColor: string; backgroundColor: string
  fillStyle: 'hachure' | 'cross-hatch' | 'solid'
  strokeWidth: number; strokeStyle: 'solid' | 'dashed' | 'dotted'
  roughness: number; opacity: number; seed: number; version: number; versionNonce: number; index: number
  groupIds: string[]
} & (
  | { type: 'rectangle'; name?: string }
  | { type: 'diamond'; name?: string }
  | { type: 'ellipse'; name?: string }
  | { type: 'arrow'; startBinding?: any; endBinding?: any; startArrowhead?: string; endArrowhead?: string; points: [string, number, string, number][] }
  | { type: 'line'; startBinding?: any; endBinding?: any; startArrowhead?: string; endArrowhead?: string; points: [string, number, string, number][] }
  | { type: 'freedraw'; points: { x: number; y: number }[]; pressures?: number[] }
  | { type: 'text'; text: string; fontSize: number; fontFamily: string; textAlign: 'left' | 'center' | 'right'; verticalAlign: 'top' | 'middle' | 'bottom'; containerId?: string; width?: number; height?: number }
  | { type: 'image'; fileId: string; scale: number; rotation?: number }
)
export type AppInstanceState = {
  activeTool: string
  selectedElementIds: string[]
  scrollX: number; scrollY: number; zoom: number
  theme: 'dark' | 'light'
  gridMode: boolean
  currentItemStrokeColor: string
  currentItemBackgroundColor: string
  currentItemFillStyle: string
  currentItemStrokeWidth: number
  currentItemStrokeStyle: string
  currentItemRoughness: number
  collaborators: { id: string; name: string; color: string; cursor: { x: number; y: number } }[]
}
export function generateId(): string { return Math.random().toString(36).slice(2) + Date.now().toString(36) }
export function generateSeed(): number { return Math.floor(Math.random() * 100000) }
