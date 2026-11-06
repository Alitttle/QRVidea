// 保利威播放器类型声明
declare global {
  interface Window {
    polyvPlayer: (options: PolyvPlayerOptions) => PolyvPlayer
  }
}

export interface PolyvPlayerOptions {
  wrap: string | HTMLElement
  width?: number | string
  height?: number | string
  vid: string
  autoplay?: boolean
  [key: string]: any
}

export interface PolyvPlayer {
  play(): void
  pause(): void
  destroy(): void
  requestFullscreen(): void
  requestPictureInPicture(): void
  on(event: string, callback: Function): void
  off(event: string, callback: Function): void
  [key: string]: any
}

export {}

