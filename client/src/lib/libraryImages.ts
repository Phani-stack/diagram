export interface LibraryImage {
  name: string
  category: string
  tags: string[]
  url: string
}

const unsplashPng = (photoId: string) =>
  `https://images.unsplash.com/${photoId}?fit=crop&crop=entropy&w=480&h=320&q=80&fm=png`

export const LIBRARY_IMAGES: LibraryImage[] = [
  {
    name: 'Circuit board',
    category: 'Electronics',
    tags: ['pcb', 'hardware', 'technology', 'microchip'],
    url: unsplashPng('photo-1518770660439-4636190af475'),
  },
  {
    name: 'Laptop workspace',
    category: 'Technology',
    tags: ['computer', 'software', 'code', 'developer'],
    url: unsplashPng('photo-1517694712202-14dd9538aa97'),
  },
  {
    name: 'Server infrastructure',
    category: 'Infrastructure',
    tags: ['server', 'cloud', 'data center', 'network'],
    url: unsplashPng('photo-1558494949-ef010cbdcc31'),
  },
  {
    name: 'Technology network',
    category: 'Technology',
    tags: ['network', 'internet', 'global', 'cloud'],
    url: unsplashPng('photo-1451187580459-43490279c0fa'),
  },
  {
    name: 'Robotics',
    category: 'Hardware',
    tags: ['robot', 'automation', 'engineering', 'machine'],
    url: unsplashPng('photo-1485827404703-89b55fcc595e'),
  },
  {
    name: 'Team collaboration',
    category: 'People',
    tags: ['team', 'planning', 'software', 'work'],
    url: unsplashPng('photo-1522071820081-009f0129c71c'),
  },
]
