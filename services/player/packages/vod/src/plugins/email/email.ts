import type { VodPlayerOptions } from '@/core/options';
import { MountedSveltePlugin } from '@/plugins/_kit/create-plugin';
import type VodPlayerCore from '@/core/vod-player-core';
import type { VideoDetail } from '@/types/video';
import { createEmailStore } from './store';
import type { EmailConfig } from './types';
import EmailSevlte from './svelte/email.svelte';

export class EmailPlugin extends MountedSveltePlugin {
  static name = 'email';

  public store = createEmailStore();

  install(vodPlayer: VodPlayerCore, options: VodPlayerOptions, videoDetail?: VideoDetail): void {
    this.bindHost(vodPlayer);
    const firstItem = videoDetail?.player.videoEmail?.[0];
    this.setupConfig({
      isOpenEmail: options.email?.isOpenEmail ?? firstItem?.isOpen ?? false,
      email: options.email?.email ?? firstItem?.email ?? '',
      buttonColor: options.email?.buttonColor || firstItem?.buttonColor || '#65B2F9',
    });
  }

  public setupConfig(emailConfig: Partial<EmailConfig> = {}): void {
    this.store.isOpenEmail.set(emailConfig.isOpenEmail ?? false);
    this.store.email.set(emailConfig.email ?? '');
    this.store.buttonColor.set(emailConfig.buttonColor ?? '#65B2F9');
    if (emailConfig.isOpenEmail) {
      this.ensureView(() => new EmailSevlte({
        target: this.host!.getRootElement(),
        props: {
          vodPlayer: this.host!,
          plugin: this,
        },
      }));
    }
  }

}
