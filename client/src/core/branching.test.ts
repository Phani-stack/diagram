import { describe, expect, it } from 'vitest'
import { addElbowArrowBranch } from './branching'
import { createElement } from './elements'
import type { ArrowElement } from './types'

function arrow(): ArrowElement {
  return createElement('arrow', 20, 30, 180, 60, { arrowHead: 'arrow' }) as ArrowElement
}

describe('addElbowArrowBranch', () => {
  it('creates a second elbow route from the same source with an arrowhead', () => {
    const original = arrow()
    const result = addElbowArrowBranch([original])
    const added = result.addedBranch

    expect(result.branches[0].routing).toBe('elbow')
    expect(result.branches[0].branchGroupId).toBe(result.branchGroupId)
    expect(added.branchGroupId).toBe(result.branchGroupId)
    expect(added.routing).toBe('elbow')
    expect(added.endArrowhead).toBe('arrow')
    expect(added.x + added.points[0].x).toBe(original.x + original.points[0].x)
    expect(added.y + added.points[0].y).toBe(original.y + original.points[0].y)
    expect(added.y + added.points[1].y).toBe(original.y + original.points[1].y + 80)
  })

  it('keeps the shared trunk aligned as additional branches are added', () => {
    const first = arrow()
    const second = addElbowArrowBranch([first])
    const third = addElbowArrowBranch([...second.branches, second.addedBranch])

    const absoluteBends = [...third.branches, third.addedBranch].map(
      (branch) => branch.x + (branch.bend ?? 0)
    )
    expect(new Set(absoluteBends).size).toBe(1)
    expect(third.addedBranch.y + third.addedBranch.points[1].y).toBe(first.y + first.points[1].y - 80)
  })

  it('fans branches sideways for a vertical source arrow', () => {
    const original = createElement('arrow', 20, 30, 20, 180, { arrowHead: 'arrow' }) as ArrowElement
    const result = addElbowArrowBranch([original])

    expect(result.addedBranch.x + result.addedBranch.points[1].x).toBe(
      original.x + original.points[1].x + 80
    )
    expect(result.addedBranch.y + result.addedBranch.points[1].y).toBe(
      original.y + original.points[1].y
    )
  })

  it('preserves individually adjusted bends when adding another branch', () => {
    const first = addElbowArrowBranch([arrow()])
    const adjusted = [
      { ...first.branches[0], bend: 24 },
      { ...first.addedBranch, bend: 56 },
    ]
    const next = addElbowArrowBranch(adjusted)

    expect(next.branches.map((branch) => branch.bend)).toEqual([24, 56])
  })
})
