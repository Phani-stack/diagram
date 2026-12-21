export interface LibraryImage {
  name: string
  url: string
  searchText: string
  isDiagram: boolean
}

function normalizeText(text: string): string {
  return text
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1 $2')
    .replace(/[^a-z0-9]+/gi, ' ')
    .trim()
    .toLowerCase()
}

export function searchKeywords(name: string): string {
  const keywords = [normalizeText(name.replace(/\.png$/i, ''))]
  if (/gate|circuit|diode|inductor|transformer|voltage|op[- ]?amp/i.test(name)) {
    keywords.push('electronics electrical schematic logic')
  }
  if (/network|topology|osi|communication/i.test(name)) {
    keywords.push('network communication architecture')
  }
  if (/cycle|engine|turbine|motor|gear|bearing|bridge|cantilever/i.test(name)) {
    keywords.push('mechanical engineering machine')
  }
  if (/tree|heap|linked.list|stack|database.schema/i.test(name)) {
    keywords.push('computer science data structure')
  }
  if (/wave|frequency|doppler|ray|lens|physics|poynting/i.test(name)) {
    keywords.push('physics science')
  }
  return keywords.join(' ')
}

function editDistanceAtMost(left: string, right: string, maximum: number): boolean {
  if (Math.abs(left.length - right.length) > maximum) return false
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index)

  for (let i = 1; i <= left.length; i++) {
    const current = [i]
    let rowMinimum = i
    for (let j = 1; j <= right.length; j++) {
      current[j] = Math.min(
        current[j - 1] + 1,
        previous[j] + 1,
        previous[j - 1] + (left[i - 1] === right[j - 1] ? 0 : 1)
      )
      rowMinimum = Math.min(rowMinimum, current[j])
    }
    if (rowMinimum > maximum) return false
    previous = current
  }

  return previous[right.length] <= maximum
}

function isAdjacentTransposition(left: string, right: string): boolean {
  if (left.length !== right.length) return false
  let mismatch = 0
  while (mismatch < left.length && left[mismatch] === right[mismatch]) mismatch++
  return (
    mismatch < left.length - 1 &&
    left[mismatch] === right[mismatch + 1] &&
    left[mismatch + 1] === right[mismatch] &&
    left.slice(mismatch + 2) === right.slice(mismatch + 2)
  )
}

function matchesToken(queryToken: string, word: string): boolean {
  if (word.includes(queryToken)) return true
  if (queryToken.length < 4) return false
  if (isAdjacentTransposition(queryToken, word)) return true
  return editDistanceAtMost(queryToken, word, queryToken.length >= 7 ? 2 : 1)
}

export function matchesLibraryText(searchText: string, query: string): boolean {
  const queryTokens = normalizeText(query).split(' ').filter(Boolean)
  if (queryTokens.length === 0) return true
  const words = searchText.split(' ')
  return queryTokens.every((queryToken) => words.some((word) => matchesToken(queryToken, word)))
}

export function matchesLibraryImage(image: LibraryImage, query: string): boolean {
  return matchesLibraryText(image.searchText, query)
}

export function isDiagramFilename(name: string): boolean {
  return !/_logo\.png$/i.test(name) && !/clipart|icon/i.test(name)
}
