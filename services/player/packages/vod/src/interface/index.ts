/**
 * 触发方式
 */
export enum TriggerMethod {
  /**
   * 未知
   */
  Unknown = 'unknown',
  /**
   * 点击
   */
  Click = 'clickButton',
  /**
   * 暂停
   */
  Pause = 'pauseScreen',
  /**
   * 结束
   */
  Ended = 'endScreen',
  /**
   * 指定时间
   */
  Time = 'timeBased',

  /**
   * 自动
   */
  Auto = 'auto',

  /**
   * 循环
   */
  Loop = 'loop',
}
