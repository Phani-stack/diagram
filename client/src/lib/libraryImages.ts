export interface LibraryImage {
  name: string
  url: string
  searchText: string
  isDiagram: boolean
}

const imageUrls = import.meta.glob<string>('../../../images/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
})

export const LIBRARY_IMAGES: LibraryImage[] = Object.entries(imageUrls).map(([path, url]) => {
  const name = path.split('/').pop() ?? path
  return {
    name,
    url,
    searchText: name.replace(/[_-]+/g, ' ').replace(/\.png$/i, '').toLowerCase(),
    isDiagram: !/_logo\.png$/i.test(name),
  }
})
