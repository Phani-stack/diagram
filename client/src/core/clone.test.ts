import { describe, expect, it } from 'vitest'
import { cloneElements } from './clone'
import { createElement } from './elements'

describe('cloneElements', () => {
  it('remaps group ids while preserving grouping among cloned elements', () => {
    const first = createElement('rectangle', 0, 0, 20, 20)
    const second = createElement('ellipse', 30, 0, 20, 20)
    first.groupIds = ['original-group']
    second.groupIds = ['original-group']

    const clones = cloneElements([first, second])

    expect(clones[0].groupIds[0]).not.toBe('original-group')
    expect(clones[1].groupIds[0]).toBe(clones[0].groupIds[0])
  })
})
