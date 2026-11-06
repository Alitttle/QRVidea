/*
 * @Date: 2024-03-18 09:56:04
 * @Description: 每个插件必须基础的基础类
 */
import type VodPlayerCore from '@/core/vod-player-core'
import type { VodPlayerOptions } from '@/core/options'
import type { VideoDetail } from '@/types/video'

abstract class Plugin {
  // 插件安装时执行
  abstract install(vodPlayer: VodPlayerCore, options: VodPlayerOptions, videoDetail?: VideoDetail): void | Promise<void>
  // 播放器移除时执行
  abstract remove(): void
}

export default Plugin
export type { Plugin }