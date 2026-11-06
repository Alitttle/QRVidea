import type { VodPlayerOptions } from '@/core/options';
import { MountedSveltePlugin } from '@/plugins/_kit/create-plugin';
import type VodPlayerCore from '@/core/vod-player-core';
import type { VideoDetail } from '@/types/video';
import { createWhatsAppStore } from './store';
import WhatsAppSvelte from './svelte/whats-app.svelte';
import type { WhatsAppConfig } from './types';

export class WhatsAppPlugin extends MountedSveltePlugin {
  static name = 'whats-app';

  public store = createWhatsAppStore();

  public install(vodPlayer: VodPlayerCore, options: VodPlayerOptions, videoDetail?: VideoDetail): void {
    this.bindHost(vodPlayer);
    this.setupConfig(options.whatsapp ?? videoDetail?.player.whatsapp ?? {});
  }

  public setupConfig(whatsAppConfig: Partial<WhatsAppConfig> = {}) {
    this.store.isOpen.set(whatsAppConfig.isOpen ?? false);
    this.store.color.set(whatsAppConfig.color ?? '#2eb742');
    this.store.phones.set(whatsAppConfig.phones ?? []);
    if (whatsAppConfig.isOpen) {
      this.ensureWhatsAppView();
    }
  }

  public openWhatsApp() {
    this.ensureWhatsAppView();
    const view = this.view as WhatsAppSvelte | undefined
    view?.open?.()
  }

  public closeWhatsApp() {
    const view = this.view as WhatsAppSvelte | undefined
    view?.close?.()
  }

  private ensureWhatsAppView() {
    this.ensureView(() => {
      return new WhatsAppSvelte({
        target: this.host!.getRootElement(),
        props: {
          vodPlayer: this.host!,
          plugin: this,
        },
      })
    })
  }
}
