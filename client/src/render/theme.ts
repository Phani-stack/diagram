export type Theme = 'light' | 'dark'

const DARK_STROKES = new Set([
  '#1e1e1e',
  '#000000',
  '#1b1b1f',
  '#111827',
  '#212529',
  '#343a40',
  '#495057',
  'black',
])
const LIGHT_FILLS = new Set(['#ffffff', 'white'])

/** Maps a stroke color to a theme-appropriate one (dark strokes become light). */
export function themedStroke(color: string, theme: Theme): string {
  if (theme !== 'dark') return color
  const c = (color || '').toLowerCase()
  if (DARK_STROKES.has(c)) return '#e6e6e6'
  return color
}

/** Maps a fill color to a theme-appropriate one (white fills become dark). */
export function themedFill(color: string, theme: Theme): string {
  if (theme !== 'dark') return color
  const c = (color || '').toLowerCase()
  if (LIGHT_FILLS.has(c)) return '#1e1e1e'
  return color
}

export function gridColor(theme: Theme): string {
  return theme === 'dark' ? '#2a2a2a' : '#e2e8f0'
}

/** Effective canvas background for the current theme. */
export function canvasBackground(theme: Theme, viewBackgroundColor: string): string {
  if (theme !== 'dark') return viewBackgroundColor
  const c = (viewBackgroundColor || '').toLowerCase()
  if (!c || LIGHT_FILLS.has(c)) return '#121212'
  return viewBackgroundColor
}
