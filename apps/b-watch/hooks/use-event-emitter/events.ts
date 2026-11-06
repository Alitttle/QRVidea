export enum EmitterEvents {
  /**
   * 显示错误页面
   * @param code 错误代码
   */
  ShowErrorPage = 'show-error-page',

  /** 设置播放器当前时间 */
  SetPlayerCurrentTime = 'SetPlayerCurrentTime',

  /** 专辑页：播放当前视频 */
  SlidePlayCurrentVideo = 'slide-play-current-video',
  /** 专辑页：暂停视频 */
  SlidePauseVideo = 'slide-pause-video',
  /** 专辑页：视频加载完成 */
  SlideVideoLoaded = 'slide-video-loaded',
  /** 专辑页：隐藏提示 */
  SlideHideTips = 'slide-hide-tips',

  /** 显示站点信息弹层 */
  ShowSiteInfoDialog = 'show-site-info-dialog',

  /** 显示微信二维码弹层 */
  ShowWeChatQRDialog = 'show-wechat-qr-dialog',
}
