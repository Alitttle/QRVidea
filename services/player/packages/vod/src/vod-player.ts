/* eslint-disable @typescript-eslint/no-explicit-any */
import type { VodPlayerOptions } from '@/core/options'
import { injectEmbedGoogleSEO } from '@/core/embed-google-seo'
import {
	applySubtitlePreview,
	clearSrtRecord,
	closeInquiryForm,
	closeSuperAction,
	closeWhatsApp,
	closeWidget,
	openInquiryForm,
	openSuperAction,
	openWhatsApp,
	openWidget,
	reloadSubtitle,
	setBrandingLogoConfig,
	setEmailConfig,
	setInquiryFormConfig,
	setProcessPreviewConfig,
	setSocialShareConfig,
	setSubtitleConfig,
	setSubtitleList,
	setSuperActionConfig,
	setTelephoneConfig,
	setVideoFocus,
	setVideoInfoConfig,
	setWhatsAppConfig,
	setWidgetConfig
} from '@/core/extras-facade'
import VodPlayerCore from './core/vod-player-core'
import { initEmbed } from './embed'
import { initVideoSlideEmbed } from './embed/video-slide'
import type { BrandingLogoConfig } from './plugins/branding-logo/types'
import type { EmailConfig } from './plugins/email/types'
import type { InquiryFormConfig } from './plugins/inquiry-form/types'
import type { ProcessPreviewConfig } from './plugins/process-preview/types'
import type { SocialShareConfig } from './plugins/social-share/types'
import type { SubtitleItem } from './plugins/subtitle/store'
import type { SubtitleConfig } from './plugins/subtitle/types'
import type { SuperActionConfig } from './plugins/super-action/types'
import type { TelephoneConfig } from './plugins/telephone/types'
import type { VideoInfoConfig } from './plugins/video-info/types'
import type { WhatsAppConfig } from './plugins/whats-app/types'
import type { WidgetConfig } from './plugins/widget/types'

class VodPlayer extends VodPlayerCore {
  static injectEmbedGoogleSEO = injectEmbedGoogleSEO

  constructor(domNode: string | Element, options?: VodPlayerOptions, callback?: (event: VodPlayer) => void) {
    const previewFlag = options?.isSubtitlePreview ?? false
    super(domNode, options, () => {
      // lazyInitUntilVisible 时 super 返回后才进视口 mount，此处再同步字幕预览标记到真实根节点
      this.setSubtitlePreviewRootState(previewFlag)
      callback?.(this)
    })
    this.setSubtitlePreviewRootState(previewFlag)
  }

  private setSubtitlePreviewRootState(value: boolean) {
    const innerRoot = this.player?.getRootElement?.() as HTMLElement | undefined
    const elements = [this.rootWrap as HTMLElement | undefined, innerRoot].filter(
      (el): el is HTMLElement => el != null,
    )

    elements.forEach((element) => {
      if (value) {
        element.setAttribute('data-subtitle-preview', 'true')
      } else {
        element.removeAttribute('data-subtitle-preview')
      }
    })
  }

  set volume(value: number) {
    this.player!.volume = value
  }

  get volume() {
    return this.player!.volume
  }

  set muted(value: boolean) {
    this.player!.muted = value
  }

  get muted() {
    return this.player!.muted
  }

  set autoplay(value: boolean) {
    this.player!.autoplay = value
  }

  get autoplay() {
    return this.player!.autoplay
  }

  set poster(value: string) {
    this.player!.poster = value
  }

  get poster() {
    return this.player!.poster
  }

  get duration() {
    return this.player!.duration
  }

  get videoStore() {
    return this.player?.videoStore;
  }

  set isSubtitlePreview(value: boolean) {
    if (this.playerOptions) {
      this.playerOptions.isSubtitlePreview = value;
    }
    this.setSubtitlePreviewRootState(value)
    applySubtitlePreview(this, value)
  }

  set inquiryFormConfig(config: Partial<InquiryFormConfig>) {
    setInquiryFormConfig(this, config)
  }

  public openInquiryForm() {
    openInquiryForm(this)
  }

  public closeInquiryForm() {
    closeInquiryForm(this)
  }

  set superActionConfig(config: Partial<SuperActionConfig>) {
    setSuperActionConfig(this, config)
  }

  public openSuperAction(): void {
    openSuperAction(this)
  }

  public closeSuperAction(): void {
    closeSuperAction(this)
  }

  set whatsAppConfig(config: Partial<WhatsAppConfig>) {
    setWhatsAppConfig(this, config)
  }

  public openWhatsApp() {
    openWhatsApp(this)
  }

  public closeWhatsApp() {
    closeWhatsApp(this)
  }

  set brandingLogoConfig(config: Partial<BrandingLogoConfig>) {
    setBrandingLogoConfig(this, config)
  }

  set socialShareConfig(config: Partial<SocialShareConfig>) {
    setSocialShareConfig(this, config)
  }

  set emailConfig(config: Partial<EmailConfig>) {
    setEmailConfig(this, config)
  }

  set telephoneConfig(config: Partial<TelephoneConfig>) {
    setTelephoneConfig(this, config)
  }

  set videoInfoConfig(config: Partial<VideoInfoConfig>) {
    setVideoInfoConfig(this, config)
  }

  set widgetConfig(config: Partial<WidgetConfig>) {
    setWidgetConfig(this, config)
  }

  public openWidget(): void {
    openWidget(this)
  }

  public closeWidget(): void {
    closeWidget(this)
  }

  set subtitleConfig(config: Partial<SubtitleConfig>) {
    setSubtitleConfig(this, config)
  }

  public reloadSubtitle() {
    reloadSubtitle(this)
  }

  public clearSrtRecord() {
    clearSrtRecord(this)
  }

  public setSubtitleList(list: SubtitleItem[]) {
    setSubtitleList(this, list)
  }

  set processPreviewConfig(config: ProcessPreviewConfig) {
    setProcessPreviewConfig(this, config)
  }

  set videoFocus(isFocus: boolean) {
    setVideoFocus(this, isFocus)
  }

  setForceMobile(value?: boolean) {
    super.setForceMobile(value)
  }

  prefetch(count = 10) {
    this.player?.videoStore.initCount(count)
  }

  getVidConfig() {
    return this.remoteConfig
  }

  requestPictureInPicture() {
    this.player?.requestPictureInPicture()
  }

  exitPictureInPicture() {
    this.player?.exitPictureInPicture()
  }

  destroy(): void {
    super.destroy();
  }
}

function logPlayerVersion() {
	globalThis.console.info('[kingsway-player]', VodPlayer.version)
}

function bootEmbedIfIife() {
  if (typeof document === 'undefined' || !document.currentScript) {
    return
  }
  initEmbed(VodPlayer)
  initVideoSlideEmbed()
}

if (import.meta.env.DEV) {
	logPlayerVersion()
}
bootEmbedIfIife()

export { initEmbed, initVideoSlideEmbed }
export default VodPlayer
