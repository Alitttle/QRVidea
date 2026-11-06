import type { VodPlayerOptions } from '@/core/options';
import Plugin from '@/core/plugins/plugin';
import type VodPlayerCore from '@/core/vod-player-core';
import type { VideoDetail } from '@/types/video';
import type { ProcessPreviewConfig } from './types';
import { createProcessPreviewStore } from './store';
import ProcessPreviewSvelte from './svelte/process-preview.svelte';

/**
 * 进度预览插件
 */
export class ProcessPreviewPlugin extends Plugin {
  static name = 'process-preview';

  public store = createProcessPreviewStore();

  private __svelte?: ProcessPreviewSvelte;
  private host?: VodPlayerCore;

  public install(vodPlayer: VodPlayerCore, options: VodPlayerOptions, videoDetail?: VideoDetail): void {
    this.host = vodPlayer;
    this.setupConfig(videoDetail?.player.spriteDetail ?? options.processPreview);
  }

  public setupConfig(config?: ProcessPreviewConfig) {
    this.store.previewConfig.set(config);
    if (config) {
      this.ensureSvelte();
    }
  }

  public remove(): void {
    this.__svelte?.$destroy();
    this.__svelte = undefined;
    this.host = undefined;
  }

  private ensureSvelte() {
    if (this.__svelte || !this.host) {
      return;
    }
    this.__svelte = new ProcessPreviewSvelte({
      target: this.host.getRootElement(),
      props: {
        vodPlayer: this.host,
        plugin: this
      },
    });
  }
}
