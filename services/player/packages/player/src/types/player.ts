// 预加载
export enum PreloadType {
  Auto = 'auto',
  Metadata = 'metadata',
  None = 'none',
  Empty = ''
}

// 播放器倍速
export interface SpeedLevel {
  key: number
  text: string
}
