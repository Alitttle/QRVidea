export interface DeviceLandscapeProbe {
  orientationType?: string
  innerWidth: number
  innerHeight: number
}

/** 判断设备视口是否为横屏（真横屏握持，而非 CSS 旋转假横屏） */
export function isDeviceLandscape(probe: DeviceLandscapeProbe): boolean {
  const type = probe.orientationType
  if (type) return type.startsWith('landscape')
  return probe.innerWidth > probe.innerHeight
}

export function readDeviceLandscapeFromWindow(win: Window & { screen?: Screen }): boolean {
  const orientation = win.screen?.orientation as { type?: string } | undefined
  return isDeviceLandscape({
    orientationType: orientation?.type,
    innerWidth: win.innerWidth,
    innerHeight: win.innerHeight
  })
}

/** 沉浸全屏下是否应使用 CSS rotate(90deg)（仅竖屏握机时需要） */
export function shouldUseCssRotateInLandscapeImmersive(deviceLandscape: boolean): boolean {
  return !deviceLandscape
}

export function shouldAutoEnterLandscapeImmersive(options: {
  deviceIsLandscape: boolean
  isLandscapeVideo: boolean
  alreadyImmersive: boolean
}): boolean {
  return options.deviceIsLandscape
    && options.isLandscapeVideo
    && !options.alreadyImmersive
}

/** 仅竖屏握机时展示「全屏」入口；物理横屏时自动沉浸，不再显示按钮 */
export function shouldShowLandscapeFullscreenEnterButton(options: {
  isLandscapeVideo: boolean
  isActiveSlide: boolean
  alreadyImmersive: boolean
  deviceIsLandscape: boolean
}): boolean {
  return options.isLandscapeVideo
    && options.isActiveSlide
    && !options.alreadyImmersive
    && !options.deviceIsLandscape
}
