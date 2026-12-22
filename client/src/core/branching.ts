import type { ArrowElement, ArrowHeadType } from './types'
import { generateId } from './types'

function isArrowHead(value: string | null | undefined): value is ArrowHeadType {
  return (
    value === 'arrow' ||
    value === 'solid-triangle' ||
    value === 'hollow-triangle' ||
    value === 'solid-diamond' ||
    value === 'hollow-diamond'
  )
}

export function addElbowArrowBranch(branches: ArrowElement[]): {
  branchGroupId: string
  branches: ArrowElement[]
  addedBranch: ArrowElement
} {
  const first = branches[0]
  if (!first || first.points.length < 2) {
    throw new Error('An arrow needs a start and end point before it can branch.')
  }

  const branchGroupId = first.branchGroupId ?? generateId()
  const start = {
    x: first.x + first.points[0].x,
    y: first.y + first.points[0].y,
  }
  const end = {
    x: first.x + first.points[first.points.length - 1].x,
    y: first.y + first.points[first.points.length - 1].y,
  }
  const bendX =
    first.x +
    (first.bend ??
      (first.points[0].x + first.points[first.points.length - 1].x) / 2)
  const head = isArrowHead(first.endArrowhead)
    ? first.endArrowhead
    : first.arrowHead ?? 'arrow'
  const now = Date.now()
  const groupedBranches = branches.map((branch) => ({
    ...branch,
    points:
      branch.points.length === 2
        ? branch.points
        : [branch.points[0], branch.points[branch.points.length - 1]],
    seed: first.seed,
    branchGroupId,
    routing: 'elbow' as const,
    bend: branch.bend ?? bendX - branch.x,
    arrowHead: head,
    endArrowhead: head,
    version: branch.version + 1,
    updated: now,
  }))

  const offsetMagnitude = Math.ceil(branches.length / 2) * 80
  const offset = branches.length % 2 === 1 ? offsetMagnitude : -offsetMagnitude
  const horizontalFlow =
    Math.abs(end.x - start.x) >= Math.abs(end.y - start.y)
  const target = horizontalFlow
    ? { x: end.x, y: end.y + offset }
    : { x: end.x + offset, y: end.y }
  const addedBranch: ArrowElement = {
    ...first,
    id: generateId(),
    seed: first.seed,
    version: 1,
    versionNonce: 1,
    x: start.x,
    y: start.y,
    width: target.x - start.x,
    height: target.y - start.y,
    points: [
      { x: 0, y: 0 },
      { x: target.x - start.x, y: target.y - start.y },
    ],
    startBinding: first.startBinding ? { ...first.startBinding } : null,
    endBinding: null,
    startArrowhead: null,
    endArrowhead: head,
    arrowHead: head,
    routing: 'elbow',
    bend: bendX - start.x,
    branchGroupId,
    groupIds: [],
    boundElements: null,
    isDeleted: false,
    updated: now,
  }

  return { branchGroupId, branches: groupedBranches, addedBranch }
}
