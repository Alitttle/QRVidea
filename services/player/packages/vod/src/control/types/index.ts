/**
 * 控制栏的显示类型
 */
export enum ControlVisibilityType {
  /** 常显 */
  Always = 'always',
  /** 移动到区域 */
  Hover = 'hover',
}

/**
 * 控制栏过渡方式
 */
export enum ControlTransition {
  /** 浅入浅出 */
  Fade = 'fade',
  /** 移动 */
  Move = 'move',
}

/**
 * 控制栏元素
 */
export enum ControlElement {
  /** 播放按钮 */
  Play = 'play',
  /** 播放进度条 */
  Progress = 'progress',
  /** 当前时间 */
  CurrentTime = 'currentTime',
  /** 音量 */
  Volume = 'volume',
  /** 全屏 */
  Fullscreen = 'fullscreen',
}
