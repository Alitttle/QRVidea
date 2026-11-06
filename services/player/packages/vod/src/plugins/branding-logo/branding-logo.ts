import type { VodPlayerOptions } from '@/core/options';
import Plugin from '@/core/plugins/plugin';
import type VodPlayerCore from '@/core/vod-player-core';
import type { VideoDetail } from '@/types/video';
import { createBrandingLogoStore } from './store';
import { BrandingLogoType, type BrandingLogoConfig } from './types';
import BrandingLogoSvelte from './svelte/branding-logo.svelte';

export class BrandingLogoPlugin extends Plugin {
  static name = 'branding-logo';

  private __svelte?: BrandingLogoSvelte;

  public store = createBrandingLogoStore();

  private host?: VodPlayerCore

  public install(vodPlayer: VodPlayerCore, options: VodPlayerOptions, videoDetail?: VideoDetail): void {
    this.host = vodPlayer
    const firstItem = videoDetail?.player.videoLogo?.[0];

    this.setupConfig({
      logoType: options.brandingLogo?.logoType ?? firstItem?.logoType,
      logoImageUrl: options.brandingLogo?.logoImageUrl ?? firstItem?.logoImageUrl,
      logoJumpUrl: options.brandingLogo?.logoJumpUrl ?? firstItem?.logoJumpUrl,
    });
  }

  public setupConfig(brandingLogoConfig: Partial<BrandingLogoConfig> = {}) {
    this.store.logoType.set(brandingLogoConfig.logoType ?? BrandingLogoType.None);
    this.store.logoImageUrl.set(brandingLogoConfig.logoImageUrl ?? '');
    this.store.logoJumpUrl.set(brandingLogoConfig.logoJumpUrl ?? '');
    if ((brandingLogoConfig.logoType ?? BrandingLogoType.None) !== BrandingLogoType.None) {
      this.ensureSvelte()
    }
  }

  public remove(): void {
    this.__svelte?.$destroy()
    this.__svelte = undefined
    this.host = undefined
  }

  private ensureSvelte() {
    if (this.__svelte || !this.host) {
      return
    }
    this.__svelte = new BrandingLogoSvelte({
      target: this.host.getRootElement(),
      props: {
        vodPlayer: this.host,
        plugin: this,
      },
    });
  }
}
