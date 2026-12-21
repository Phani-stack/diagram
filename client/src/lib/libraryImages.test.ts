import { describe, expect, it } from 'vitest'
import {
  isDiagramFilename,
  matchesLibraryImage,
  searchKeywords,
  type LibraryImage,
} from './libraryImageSearch'

function image(name: string): LibraryImage {
  return { name, url: '', searchText: searchKeywords(name), isDiagram: isDiagramFilename(name) }
}

describe('library image search', () => {
  it('matches separate filename words and common technical keywords', () => {
    const network = image('NetworkTopology-Mesh.png')

    expect(matchesLibraryImage(network, 'network mesh')).toBe(true)
    expect(matchesLibraryImage(network, 'communication topology')).toBe(true)
  })

  it('tolerates small typos and adjacent transposed letters', () => {
    const circuit = image('Circuit_diagram.png')

    expect(matchesLibraryImage(circuit, 'diagrma')).toBe(true)
    expect(matchesLibraryImage(circuit, 'circut')).toBe(true)
  })

  it('excludes logos and clipart from the diagrams gallery', () => {
    expect(isDiagramFilename('Circuit_diagram.png')).toBe(true)
    expect(isDiagramFilename('react_logo.png')).toBe(false)
    expect(isDiagramFilename('Kawaii_erlenmeyer_flask_with_liquid_clipart.png')).toBe(false)
    expect(isDiagramFilename('Linked-list-icon-rounded.png')).toBe(false)
  })
})
