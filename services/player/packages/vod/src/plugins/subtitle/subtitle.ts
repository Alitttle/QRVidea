import Plugin from '@/core/plugins/plugin';
import type VodPlayerCore from '@/core/vod-player-core';
import SubtitleSvelte from './svelte/subtitle.svelte';
import { createSubtitleStore, type SubtitleItem } from './store';
import { get } from 'svelte/store';
import type { GetSubtitleFn, SubtitleConfig, SubtitleStyleConfig } from './types';
import type { VodPlayerOptions } from '@/core/options';
import type { VideoDetail } from '@/types/video';

export class SubtitlePlugin extends Plugin {
  static name = 'new-subtitle';

  public store = createSubtitleStore();

  private __svelte?: SubtitleSvelte;

  private __vodPlayer?: VodPlayerCore;

  private __getSubtitle?: GetSubtitleFn;

  private normalizeSubtitleStyle(subtitleStyle?: string | SubtitleStyleConfig): SubtitleStyleConfig {
    if (!subtitleStyle) {
      return {};
    }

    const rawStyle = typeof subtitleStyle === 'string' ? this.parseSubtitleStyle(subtitleStyle) : subtitleStyle;

    return {
      fontFamily: rawStyle.fontFamily,
      fontSize: rawStyle.fontSize,
      fontColor: rawStyle.fontColor,
      backgroundColor: rawStyle.backgroundColor,
      webkitTextStroke: rawStyle.webkitTextStroke,
      webkitBackgroundClip: rawStyle.webkitBackgroundClip,
      textAlign: rawStyle.textAlign ?? 'center',
    };
  }

  private parseSubtitleStyle(subtitleStyle: string): SubtitleStyleConfig {
    try {
      return JSON.parse(subtitleStyle) as SubtitleStyleConfig;
    } catch (error) {
      return {};
    }
  }

  public install(vodPlayer: VodPlayerCore, options: VodPlayerOptions, videoDetail?: VideoDetail): void {
    this.__vodPlayer = vodPlayer;

    this.setupConfig({
      subtitleEnabled: options.subtitle?.subtitleEnabled ?? videoDetail?.player.isOpenSubtitle,
      subtitleOpened:
        options.subtitle?.subtitleOpened ??
        (get(vodPlayer.store.languageTracks).length > 0 ? true : undefined),
      getSubtitle: options.subtitle?.getSubtitle,
      subtitleStyle: options.subtitle?.subtitleStyle ?? videoDetail?.player.subtitleStyle,
    });

    if (get(vodPlayer.store.languageTracks).length === 0) {
      this.store.subtitleOpened.set(false);
    }

    this.__svelte = new SubtitleSvelte({
      target: vodPlayer.getRootElement(),
      props: {
        vodPlayer,
        plugin: this,
      },
    });
  }

  public setupConfig(config: Partial<SubtitleConfig>) {
    this.store.subtitleEnabled.set(config.subtitleEnabled ?? get(this.store.subtitleEnabled));
    this.store.subtitleOpened.set(config.subtitleOpened ?? get(this.store.subtitleOpened));
    this.store.subtitleStyle.set(
      config.subtitleStyle
        ? this.normalizeSubtitleStyle(config.subtitleStyle)
        : get(this.store.subtitleStyle)
    );
    if (config.getSubtitle) {
      this.__getSubtitle = config.getSubtitle;
    }
  }

  /**
   * 重新加载字幕
   */
  public reloadSubtitle() {
    if (!this.__vodPlayer) {
      return;
    }

    this.store.clearPromise();
    this.loadCurrentSrt();
  }

  /**
   * 清除 srt 的加载记录
   */
  public clearSrtRecord() {
    this.store.clearPromise();
  }

  /**
   * 加载当前语言的字幕文件
   */
  public async loadCurrentSrt() {
    if (!this.__vodPlayer) {
      return;
    }

    const currentLanguage = get(this.__vodPlayer.store.currentLanguage);
    const languageTracks = get(this.__vodPlayer.store.languageTracks);

    const index = languageTracks.findIndex(item => item.language === currentLanguage);
    if (index === -1) return;
    const item = languageTracks[index];
    let subtitleList: SubtitleItem[] = [];

    if (this.__getSubtitle) {
      subtitleList = await this.__getSubtitle(item.language);
    } else {
      subtitleList = await this.store.loadSrt(item.srtUrl);
    }

    this.setSubtitleList(subtitleList);
  }

  /**
   * 设置当前的字幕列表
   * @param list 字幕列表
   */
  public setSubtitleList(list: SubtitleItem[]) {
    this.store.subtitleList.set(list);

    this.__vodPlayer?.emit('subtitle-loaded', list);
  }

  public getSubtitleList() {
    return get(this.store.subtitleList);
  }

  public remove(): void {
    this.__svelte?.$destroy();
  }
}
