/*
 * @Date: 2024-02-29 18:17:54
 * @Description: 微指令集，用于更细粒度的拆分函数，以及浏览器兼容也在这里进行处理，processor里的 command 只是单纯的调用微指令而已
 */
export const microCommands = {
  /**
   * @description: 进入画中画
   * @param {HTMLVideoElement} videoRef video元素
   * @return {void}
   */
  enterPictureInPicture(videoRef: HTMLVideoElement) {
    if (!document.pictureInPictureEnabled) {
      console.error('当前浏览器不支持画中画模式')
      return
    }
    videoRef.requestPictureInPicture()
  },
  /**
   * @description: 离开画中画
   * @return {void}
   */
  exitPictureInPicture() {
    document.exitPictureInPicture()
  },
  /**
   * @description: 进入全屏，因为ios会比较特殊，只有video标签有全屏方法
   * @param {Element} target 元素
   * @param {HTMLVideoElement} videoTarget 视频元素
   * @return {void}
   */
  enterFullscreen(target: Element, videoTarget: HTMLVideoElement): Promise<void> {
    if (target.requestFullscreen) {
      return target.requestFullscreen()
      // @ts-ignore
    } else if (videoTarget.webkitEnterFullscreen) {
      // @ts-ignore
      return videoTarget.webkitEnterFullscreen()
    } else {
      console.error('当前浏览器不支持全屏模式')
    }
    return Promise.resolve();
  },
  /**
   * @description: 退出全屏
   * @return {void}
   */
  exitFullscreen() {
    return document.exitFullscreen()
  },
  /**
   * @description: 播放
   * @param {HTMLVideoElement} videoRef 视频元素
   * @return {void}
   */
  play(videoRef: HTMLVideoElement) {
    videoRef.play()
  },
  /**
   * @description: 暂停
   * @param {HTMLVideoElement} videoRef 视频元素
   * @return {void}
   */
  pause(videoRef: HTMLVideoElement) {
    videoRef.pause()
  },
  /**
   * @description: 设置自动播放
   * @param {HTMLVideoElement} videoRef 视频元素
   * @param {boolean} open
   * @return {void}
   */
  setAutoplay(videoRef: HTMLVideoElement, open: boolean) {
    videoRef.autoplay = open
  },
  /**
   * @description: 设置音量
   * @param {HTMLVideoElement} videoRef 视频元素
   * @param {number} volume 音量值，0-1之间，默认为1
   * @return {void}
   */
  setVolume(videoRef: HTMLVideoElement, volume: number) {
    videoRef.volume = volume
  },
  /**
   * @description: 设置静音
   * @param {HTMLVideoElement} videoRef 视频元素
   * @param {boolean} close true/false
   * @return {void}
   */
  setMuted(videoRef: HTMLVideoElement, close: boolean) {
    videoRef.muted = close
  },
  /**
   * @description: 是否开启循环播放
   * @param {HTMLVideoElement} videoRef 视频元素
   * @param {boolean} loop true/false
   * @return {void}
   */
  setLoop(videoRef: HTMLVideoElement, loop: boolean) {
    videoRef.loop = loop
  },
  /**
   * @description: 设置封面
   * @param {HTMLVideoElement} videoRef 视频元素
   * @param {string} poster 封面图地址
   * @return {void}
   */
  setPoster(videoRef: HTMLVideoElement, poster: string) {
    if (poster) {
      videoRef.poster = poster
    } else {
      videoRef.removeAttribute('poster')
    }
  },
  /**
   * @description: 设置视频链接
   * @param {HTMLVideoElement} videoRef 视频元素
   * @param {string} source 视频地址
   * @return {void}
   */
  setVideoSource(videoRef: HTMLVideoElement, source: string) {
    videoRef.src = source
  },
  /**
   * @description: 设置视频倍速
   * @param {HTMLVideoElement} videoRef 视频元素
   * @param {number} rate 倍率
   * @return {void}
   */  
  setPlaybackRate(videoRef: HTMLVideoElement, rate: number) {
    videoRef.playbackRate = rate
  }
}