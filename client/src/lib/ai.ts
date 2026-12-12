import { api } from './api'

export interface SketchShape {
  type: string
  x: number
  y: number
  width: number
  height: number
  text?: string
  strokeColor?: string
  backgroundColor?: string
  strokeWidth?: number
}

export type AiActionType =
  | 'create'
  | 'delete'
  | 'update'
  | 'add'
  | 'remove'
  | 'style'
  | 'move'
  | 'resize'
  | 'rotate'
  | 'duplicate'
  | 'layer'
  | 'lock'
  | 'unlock'
  | 'text'
  | 'canvas'
  | 'select'
  | 'group'
  | 'ungroup'

export interface AiElementSpec {
  type: string
  x?: number
  y?: number
  width?: number
  height?: number
  angle?: number
  text?: string
  title?: string
  attributes?: string[]
  methods?: string[]
  stereotype?: string
  points?: { x: number; y: number }[]
  strokeColor?: string
  backgroundColor?: string
  fillStyle?: string
  strokeWidth?: number
  strokeStyle?: string
  roughness?: number
  opacity?: number
  fontSize?: number
  textAlign?: string
  arrowHead?: string
  routing?: string
}

export interface AiCanvasSpec {
  viewBackgroundColor?: string
  gridEnabled?: boolean
  zoom?: number
  scrollX?: number
  scrollY?: number
}

export interface AiAction {
  type: AiActionType
  // targeting existing elements
  id?: string
  ids?: string[]
  name?: string
  elementType?: string
  scope?: string
  // create
  element?: AiElementSpec
  elements?: AiElementSpec[]
  // transform
  dx?: number
  dy?: number
  dw?: number
  dh?: number
  x?: number
  y?: number
  width?: number
  height?: number
  angle?: number
  // style
  strokeColor?: string
  backgroundColor?: string
  fillStyle?: string
  strokeWidth?: number
  strokeStyle?: string
  roughness?: number
  opacity?: number
  fontSize?: number
  textAlign?: string
  arrowHead?: string
  routing?: string
  // class / text content
  title?: string
  attributes?: string[]
  methods?: string[]
  stereotype?: string
  text?: string
  merge?: boolean
  // layer
  position?: string
  // canvas
  canvas?: AiCanvasSpec
}

export interface AiClassData {
  name: string
  stereotype?: string
  attributes?: string[]
  methods?: string[]
  strokeColor?: string
  backgroundColor?: string
  strokeWidth?: number
}

export interface AiRelationData {
  from: string
  to: string
  type?: string
  routing?: string
}

export interface DiagramSpec {
  classes?: AiClassData[]
  relations?: AiRelationData[]
}

export type AiResult =
  | { kind: 'uml'; classes: AiClassData[]; relations?: AiRelationData[]; viewBackgroundColor?: string }
  | { kind: 'sketch'; shapes: SketchShape[]; viewBackgroundColor?: string; plan?: unknown }
  | { kind: 'question'; question: string; options?: string[] }
  | { kind: 'action'; actions: AiAction[]; summary?: string }
  | { kind: 'answer'; text: string; onBoard?: boolean }

export type Mode = 'uml' | 'sketch' | 'edit'

// ---------------------------------------------------------------- prompts

// ---------------------------------------------------------------- mode detection

export function detectMode(prompt: string, hasCanvas: boolean): Mode {
  const p = prompt.toLowerCase()
  // Only explicit diagram requests generate a multi-class UML diagram.
  const isDiagram =
    /\b(uml|diagram|schema|er diagram|class diagram|entity relationship)\b/.test(p)
  const isPluralClasses = /\bclasses\b/.test(p)
  const isDraw = /\b(draw|sketch|paint|illustrate)\b/.test(p)
  const isUml =
    /\b(class|classes|uml|entity|entities|schema|table|tables|er diagram|interface|inherit|inheritance|relationship|relationships|association|composition|aggregation)\b/.test(
      p
    )

  if (isDiagram || isPluralClasses) return 'uml'
  if (isDraw) return 'sketch'
  // Everything else is a precise command for the agent (create exactly what is asked).
  if (hasCanvas) return 'edit'
  if (isUml) return 'edit'
  return 'sketch'
}

// ---------------------------------------------------------------- main entry

export async function generateDiagram(
  prompt: string,
  history: { role: 'user' | 'assistant'; content: string }[] = [],
  canvasSummary = ''
): Promise<AiResult> {
  // All model interaction happens on the backend using the signed-in user's
  // provider, model and encrypted API key.
  const { result } = await api.generate(prompt, history, canvasSummary)
  return result as AiResult
}

