import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  LANDSCAPE_FS_WRAP_PREFIX,
  landscapeFsWrapId,
  parseLandscapeFsWrapVideoId,
  requestElementFullscreen,
  exitDocumentFullscreen
} from './fullscreenApi'

describe('landscapeFsWrapId', () => {
  it('builds id with prefix', () => {
    expect(landscapeFsWrapId('abc')).toBe(`${LANDSCAPE_FS_WRAP_PREFIX}abc`)
  })
})

describe('parseLandscapeFsWrapVideoId', () => {
  it('returns null for null or wrong prefix', () => {
    expect(parseLandscapeFsWrapVideoId(null)).toBe(null)
    expect(parseLandscapeFsWrapVideoId({ id: 'other' } as unknown as Element)).toBe(null)
  })

  it('extracts video id from wrap element', () => {
    const el = { id: landscapeFsWrapId('vid-1') } as unknown as Element
    expect(parseLandscapeFsWrapVideoId(el)).toBe('vid-1')
  })
})

describe('requestElementFullscreen', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('calls requestFullscreen when available', async () => {
    const el = {
      requestFullscreen: vi.fn().mockResolvedValue(undefined)
    } as unknown as HTMLElement
    await requestElementFullscreen(el)
    expect(el.requestFullscreen).toHaveBeenCalledOnce()
  })

  it('falls back to webkitRequestFullscreen', async () => {
    const el = {
      webkitRequestFullscreen: vi.fn()
    } as unknown as HTMLElement
    await requestElementFullscreen(el)
    expect(el.webkitRequestFullscreen).toHaveBeenCalledOnce()
  })
})

describe('exitDocumentFullscreen', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('calls document.exitFullscreen when available', async () => {
    const exitFullscreen = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('document', { exitFullscreen } as unknown as Document)
    await exitDocumentFullscreen()
    expect(exitFullscreen).toHaveBeenCalledOnce()
  })
})
