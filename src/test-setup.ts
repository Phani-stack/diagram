import { vi } from 'vitest'
vi.mock('jsdom', () => {
  const actual = require('jsdom')
  return actual
})
