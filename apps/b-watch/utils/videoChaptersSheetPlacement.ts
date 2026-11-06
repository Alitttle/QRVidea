export type VideoChaptersSheetPlacement = 'bottom' | 'right'

export interface VideoChaptersSheetPresentation {
  placement: VideoChaptersSheetPlacement
  teleportTo: 'body'
  stageLocalLayout: boolean
}

export function resolveVideoChaptersSheetPresentation(
  isLandscapeRotateImmersive: boolean
): VideoChaptersSheetPresentation {
  return {
    placement: isLandscapeRotateImmersive ? 'right' : 'bottom',
    teleportTo: 'body',
    stageLocalLayout: isLandscapeRotateImmersive
  }
}
