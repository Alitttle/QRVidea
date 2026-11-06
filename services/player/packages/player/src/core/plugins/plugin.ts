/*
 * @Date: 2024-03-22 23:39:22
 * @Description: 插件抽象类
 */
import PlayerCore from '@player/core/player-core'

abstract class Plugin {
  // 插件安装时执行
  abstract install(playerCore: PlayerCore): void
  // 播放器移除时执行
  abstract remove(): void
}

export default Plugin
