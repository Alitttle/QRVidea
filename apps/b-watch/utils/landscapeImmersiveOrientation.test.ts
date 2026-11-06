import { describe, expect, it } from 'vitest'
import {
  isDeviceLandscape,
  shouldAutoEnterLandscapeImmersive,
  shouldShowLandscapeFullscreenEnterButton,
  shouldUseCssRotateInLandscapeImmersive
} from './landscapeImmersiveOrientation'

describe('isDeviceLandscape', () => {
  it('returns true for landscape-primary orientation type', () => {
    expect(isDeviceLandscape({
      orientationType: 'landscape-primary',
      innerWidth: 390,
      innerHeight: 844
    })).toBe(true)
  })

  it('returns false for portrait-primary orientation type', () => {
    expect(isDeviceLandscape({
      orientationType: 'portrait-primary',
      innerWidth: 844,
      innerHeight: 390
    })).toBe(false)
  })

  it('falls back to width/height when orientation type is missing', () => {
    expect(isDeviceLandscape({
      innerWidth: 800,
      innerHeight: 400
    })).toBe(true)
    expect(isDeviceLandscape({
      innerWidth: 400,
      innerHeight: 800
    })).toBe(false)
  })
})

describe('shouldUseCssRotateInLandscapeImmersive', () => {
  it('uses css rotate only when device is portrait', () => {
    expect(shouldUseCssRotateInLandscapeImmersive(false)).toBe(true)
    expect(shouldUseCssRotateInLandscapeImmersive(true)).toBe(false)
  })
})

describe('shouldAutoEnterLandscapeImmersive', () => {
  it('auto-enters only for landscape device + landscape video', () => {
    expect(shouldAutoEnterLandscapeImmersive({
      deviceIsLandscape: true,
      isLandscapeVideo: true,
      alreadyImmersive: false
    })).toBe(true)
    expect(shouldAutoEnterLandscapeImmersive({
      deviceIsLandscape: false,
      isLandscapeVideo: true,
      alreadyImmersive: false
    })).toBe(false)
    expect(shouldAutoEnterLandscapeImmersive({
      deviceIsLandscape: true,
      isLandscapeVideo: true,
      alreadyImmersive: true
    })).toBe(false)
  })
})

describe('shouldShowLandscapeFullscreenEnterButton', () => {
  it('hides enter button when device is physically landscape', () => {
    expect(shouldShowLandscapeFullscreenEnterButton({
      isLandscapeVideo: true,
      isActiveSlide: true,
      alreadyImmersive: false,
      deviceIsLandscape: true
    })).toBe(false)
    expect(shouldShowLandscapeFullscreenEnterButton({
      isLandscapeVideo: true,
      isActiveSlide: true,
      alreadyImmersive: false,
      deviceIsLandscape: false
    })).toBe(true)
  })
})
