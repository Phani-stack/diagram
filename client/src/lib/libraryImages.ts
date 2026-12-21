import { isDiagramFilename, searchKeywords } from './libraryImageSearch'
import type { LibraryImage } from './libraryImageSearch'

export type { LibraryImage } from './libraryImageSearch'
export { isDiagramFilename, matchesLibraryImage } from './libraryImageSearch'

const imageUrls = import.meta.glob<string>('../../../images/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
})

export const LIBRARY_IMAGES: LibraryImage[] = Object.entries(imageUrls).map(([path, url]) => {
  const name = path.split('/').pop() ?? path
  const isDiagram = isDiagramFilename(name)
  return {
    name,
    url,
    searchText: `${searchKeywords(name)}${isDiagram ? ' diagram' : ''}`,
    isDiagram,
  }
})
