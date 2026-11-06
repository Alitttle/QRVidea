// 开发环境嵌入方式入口文件
import VodPlayer from './vod-player'

  // 将 VodPlayer 挂载到全局对象，模拟生产环境的全局变量
  ; (window as any).VodPlayer = VodPlayer

// 开发环境调试信息
console.log('🎬 Kingsway VOD Player - 开发模式已启动')
console.log('📺 找到的播放器元素:', document.querySelectorAll('[data-kingsway-player]').length)