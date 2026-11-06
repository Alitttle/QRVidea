import type { VodPlayerOptions } from "@/core/options";
import Plugin from "@/core/plugins/plugin";
import type VodPlayerCore from "@/core/vod-player-core";
import type { VideoDetail } from "@/types/video";

export type ReportType = 'play' | 'submission' | 'super-action' | 'whatsapp' | 'email' | 'phone' | 'share' | 'logo' | 'widget' | 'watch-time';

/**
 * 播放统计插件（墨西哥/QRVeo 分支已禁用网络上报）。
 * 保留 reportData API，避免各交互插件调用处报错。
 */
export class DataReportPlugin extends Plugin {
  static name = 'data-report';

  /**
   * 上报数据（已禁用网络请求）
   * @param type 上报类型
   */
  public reportData(_type: ReportType) {
    // no-op: playback statistics reporting disabled
  }

  install(_vodPlayer: VodPlayerCore, _options: VodPlayerOptions, _videoDetail?: VideoDetail): void {
    // no-op
  }

  remove(): void {
    // no-op
  }
}
