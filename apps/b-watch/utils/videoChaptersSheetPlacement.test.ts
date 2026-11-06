import { describe, expect, it } from 'vitest'
import {
  resolveVideoChaptersSheetPresentation
} from './videoChaptersSheetPlacement'

describe('resolveVideoChaptersSheetPresentation', () => {
  it('uses bottom sheet defaults in regular mode', () => {
    expect(resolveVideoChaptersSheetPresentation(false)).toEqual({
      placement: 'bottom',
      teleportTo: 'body',
      stageLocalLayout: false
    })
  })

  it('uses rotated right side panel presentation in landscape immersive mode', () => {
    expect(resolveVideoChaptersSheetPresentation(true)).toEqual({
      placement: 'right',
      teleportTo: 'body',
      stageLocalLayout: true
    })
  })
})
