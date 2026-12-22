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

  it('remaps branch ids while preserving branches in cloned arrows', () => {
    const first = createElement('arrow', 0, 0, 20, 20) as import('./types').ArrowElement
    const second = createElement('arrow', 0, 0, 20, 40) as import('./types').ArrowElement
    first.branchGroupId = 'original-branch'
    second.branchGroupId = 'original-branch'

    const clones = cloneElements([first, second])

    expect(clones[0].type).toBe('arrow')
    expect(clones[1].type).toBe('arrow')
    if (clones[0].type !== 'arrow' || clones[1].type !== 'arrow') return
    expect(clones[0].branchGroupId).not.toBe('original-branch')
    expect(clones[1].branchGroupId).toBe(clones[0].branchGroupId)
  })
})
