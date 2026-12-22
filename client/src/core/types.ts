import { customAlphabet } from 'nanoid'
const nanoid = customAlphabet('0123456789abcdefghijklmnopqrstuvwxyz', 12)

export type ElementType =
  | 'rectangle'
  | 'diamond'
  | 'ellipse'
  | 'arrow'
  | 'line'
  | 'freedraw'
  | 'text'
  | 'image'
  | 'frame'
  | 'class'

export interface Point {
  x: number
  y: number
}

export interface BoundElement {
  elementId: string
  focus: number
  gap: number
}

/**
 * An arrow endpoint attachment. `fx`/`fy` are the normalized position of the
 * attachment point inside the shape's bounding box (0..1), so the arrow can
 * attach anywhere on the object's boundary and follow it when it moves/resizes.
 */
export interface Binding {
  elementId: string
  focus: number
  gap: number
  fx?: number
  fy?: number
}

export interface ElementBase {
  id: string
  type: ElementType
  x: number
  y: number
  width: number
  height: number
  angle: number
  strokeColor: string
  backgroundColor: string
  fillStyle: 'hachure' | 'cross-hatch' | 'solid'
  strokeWidth: number
  strokeStyle: 'solid' | 'dashed' | 'dotted'
  roughness: 0 | 1 | 2
  opacity: number
  seed: number
  version: number
  versionNonce: number
  index: string
  groupIds: string[]
  boundElements: BoundElement[] | null
  isDeleted: boolean
  locked: boolean
  roundness: { type: number } | null
  updated: number
}

export interface TextElement extends ElementBase {
  type: 'text'
  text: string
  fontSize: number
  fontFamily: string
  textAlign: 'left' | 'center' | 'right'
  verticalAlign: 'top' | 'middle' | 'bottom'
  containerId: string | null
  width: number
  height: number
  bold?: boolean
  italic?: boolean
  underline?: boolean
  strike?: boolean
}

export type ArrowHeadType =
  | 'arrow'
  | 'solid-triangle'
  | 'hollow-triangle'
  | 'solid-diamond'
  | 'hollow-diamond'

export type ArrowRouting = 'straight' | 'elbow' | 'curved'

export interface FixedSegment {
  index: number
  start: Point
  end: Point
}

export interface ArrowElement extends ElementBase {
  type: 'arrow'
  points: Point[]
  startBinding: Binding | null
  endBinding: Binding | null
  startArrowhead: string | null
  endArrowhead: string | null
  arrowHead?: ArrowHeadType
  routing?: ArrowRouting
  bend?: number
  elbowed?: boolean
  branchGroupId?: string
  fixedSegments?: FixedSegment[]
  startIsSpecial?: boolean
  endIsSpecial?: boolean
}

export interface LineElement extends ElementBase {
  type: 'line'
  points: Point[]
  startBinding: Binding | null
  endBinding: Binding | null
  startArrowhead: string | null
  endArrowhead: string | null
  routing?: ArrowRouting
  bend?: number
}

export interface FreedrawElement extends ElementBase {
  type: 'freedraw'
  points: Point[]
  pressures?: number[]
}

export interface RectangleElement extends ElementBase {
  type: 'rectangle'
  name?: string
}

export interface DiamondElement extends ElementBase {
  type: 'diamond'
  name?: string
}

export interface EllipseElement extends ElementBase {
  type: 'ellipse'
  name?: string
}

export interface ImageElement extends ElementBase {
  type: 'image'
  fileId: string
  scale: number
  rotation?: number
  dataUrl?: string
}

export interface FrameElement extends ElementBase {
  type: 'frame'
  name?: string
  x: number
  y: number
  width: number
  height: number
  angle: number
  seed: number
  version: number
  versionNonce: number
  index: string
  frameId: string
  background: string
  strokeColor: string
  strokeWidth: number
  radius: number
  boundElements: any[]
  padding: number
}

export interface ClassElement extends ElementBase {
  type: 'class'
  title: string
  attributes: string
  methods: string
  stereotype?: string
}

export type ExcalidrawDataElement =
  | TextElement
  | ArrowElement
  | LineElement
  | FreedrawElement
  | RectangleElement
  | DiamondElement
  | EllipseElement
  | ImageElement
  | FrameElement
  | ClassElement

export interface AppState {
  activeTool: string
  toolLocked: boolean
  previousTool: string
  selectedElementIds: Record<string, true>
  scrollX: number
  scrollY: number
  zoom: number
  theme: 'light' | 'dark'
  gridEnabled: boolean
  editingTextId: string | null
  draggingElement: string | null
  currentItemStyle: Partial<ElementBase>
  currentArrowHead: 'none' | ArrowHeadType
  viewBackgroundColor: string
}

export function generateId(): string {
  return nanoid()
}

export function generateSeed(): number {
  return Math.floor(Math.random() * 100000)
}
