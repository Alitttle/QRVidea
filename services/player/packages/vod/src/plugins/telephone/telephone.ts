import type { VodPlayerOptions } from '@/core/options';
import { MountedSveltePlugin } from '@/plugins/_kit/create-plugin';
import type VodPlayerCore from '@/core/vod-player-core';
import type { VideoDetail } from '@/types/video';
import { createTelephoneStore, defaultPhoneAreaCode } from './store';
import TelephoneSevlte from './svelte/telephone.svelte';
import type { TelephoneConfig } from './types';

export class TelephonePlugin extends MountedSveltePlugin {
  static name = 'telephone';

  public store = createTelephoneStore();

  install(vodPlayer: VodPlayerCore, options: VodPlayerOptions, videoDetail?: VideoDetail): void {
    this.bindHost(vodPlayer);
    const firstItem = videoDetail?.player.videoPhone?.[0];
    this.setupConfig({
      isOpenPhone: options.telephone?.isOpenPhone ?? firstItem?.isOpen ?? false,
      phone: options.telephone?.phone ?? firstItem?.phone ?? '',
      phoneAreaCode: options.telephone?.phoneAreaCode || firstItem?.areaCode || defaultPhoneAreaCode,
      buttonColor: options.telephone?.buttonColor ?? firstItem?.buttonColor ?? '#4BB68D',
    });
  }

  public setupConfig(telephoneConfig: Partial<TelephoneConfig> = {}): void {
    this.store.isOpenPhone.set(telephoneConfig.isOpenPhone ?? false);
    this.store.phone.set(telephoneConfig.phone ?? '');
    this.store.phoneAreaCode.set(telephoneConfig.phoneAreaCode || defaultPhoneAreaCode);
    this.store.buttonColor.set(telephoneConfig.buttonColor ?? '#4BB68D');
    if (telephoneConfig.isOpenPhone) {
      this.ensureView(() => new TelephoneSevlte({
        target: this.host!.getRootElement(),
        props: {
          vodPlayer: this.host!,
          plugin: this,
        },
      }));
    }
  }

}
