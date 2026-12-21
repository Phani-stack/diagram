import { describe, expect, it } from 'vitest'
import { themedStroke } from './theme'

describe('theme-aware stroke colors', () => {
  it.each(['#212529', '#343a40', '#495057'])(
    'brightens diagram stroke %s in dark mode',
    (color) => {
      expect(themedStroke(color, 'dark')).toBe('#e6e6e6')
    }
  )

  it('preserves the original stroke color in light mode', () => {
    expect(themedStroke('#343a40', 'light')).toBe('#343a40')
  })
})
