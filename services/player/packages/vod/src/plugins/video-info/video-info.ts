import type { VodPlayerOptions } from '@/core/options'
import Plugin from '@/core/plugins/plugin'
import type VodPlayerCore from '@/core/vod-player-core'
import type { VideoDetail, VideoSeoPageList } from '@/types/video'
import { createVideoInfoStore } from './store'
import VideoInfoSvelte from './svelte/video-info.svelte'
import type { VideoInfoConfig } from './types'
import { get } from 'svelte/store'

export class VideoInfoPlugin extends Plugin {
	static name = 'video-info'

	public store = createVideoInfoStore()

	private __svelte?: VideoInfoSvelte
	private host?: VodPlayerCore
	private seoPageList: VideoSeoPageList[] = []
	private unsubscribeSeoPageLanguage?: () => void
	private unsubscribeCurrentLanguage?: () => void

	public install(
		vodPlayer: VodPlayerCore,
		options: VodPlayerOptions,
		videoDetail?: VideoDetail
	): void {
		this.host = vodPlayer
		this.setupConfig({
			showTitle: options.videoInfo?.showTitle,
			title: options.videoInfo?.title || videoDetail?.sourceVideoName,
			showDescription: options.videoInfo?.showDescription,
			description: options.videoInfo?.description ?? videoDetail?.description,
			showBrandLogo: options.videoInfo?.showBrandLogo,
			brandLogo: options.videoInfo?.brandLogo || videoDetail?.brand?.logo,
			showMore: options.videoInfo?.showMore,
			moreBtnPosition: options.videoInfo?.moreBtnPosition
		})

		// 处理多语言 SEO 信息
		this.seoPageList = videoDetail?.player?.seoPageList ?? []
		const applySeoContent = (lang?: string) => {
			if (!lang) return
			const found = this.seoPageList.find((item) => item.language === lang)
			if (!found) return
			this.store.title.set(found.title || '')
			this.store.showTitle.set(options.videoInfo?.showTitle ?? !!found.title)
			this.store.description.set(found.description || '')
			this.store.showDescription.set(options.videoInfo?.showDescription ?? !!found.description)
		}
		// 初始化时尝试应用当前语言（优先 seoPageLanguage，其次 currentLanguage）
		const initialSeoLang =
			get(vodPlayer.store.seoPageLanguage) || get(vodPlayer.store.currentLanguage)
		applySeoContent(initialSeoLang)
		// 监听语言切换
		this.unsubscribeSeoPageLanguage = vodPlayer.store.seoPageLanguage.subscribe((lang) => {
			applySeoContent(lang || get(vodPlayer.store.currentLanguage))
		})
		this.unsubscribeCurrentLanguage = vodPlayer.store.currentLanguage.subscribe((lang) => {
			applySeoContent(lang || get(vodPlayer.store.seoPageLanguage))
		})

		// 处理 cta
		if (options.videoInfo?.showCta) {
			const seoPage = videoDetail?.player.seoPage
			this.store.showCta.set(seoPage?.isOpenCTA ?? false)
			this.store.ctaInfo.set(seoPage)
		}

		if (
			get(this.store.showTitle) ||
			get(this.store.showDescription) ||
			get(this.store.showBrandLogo) ||
			get(this.store.showMore) ||
			get(this.store.showCta)
		) {
			this.ensureSvelte()
		}
	}

	public setupConfig(config: Partial<VideoInfoConfig>) {
		this.store.showTitle.set(config.showTitle ?? false)
		this.store.title.set(config.title || '')
		this.store.showDescription.set(config.showDescription ?? false)
		this.store.description.set(config.description || '')
		this.store.showBrandLogo.set(config.showBrandLogo ?? false)
		this.store.brandLogo.set(config.brandLogo || '')
		this.store.showMore.set(config.showMore ?? false)
		this.store.moreBtnPosition.set(config.moreBtnPosition ?? 'after-description')
		if (
			config.showTitle ||
			config.showDescription ||
			config.showBrandLogo ||
			config.showMore ||
			config.showCta
		) {
			this.ensureSvelte()
		}
	}

	public remove(): void {
		this.__svelte?.$destroy()
		this.__svelte = undefined
		this.host = undefined
		this.unsubscribeSeoPageLanguage?.()
		this.unsubscribeCurrentLanguage?.()
	}

	private ensureSvelte() {
		if (this.__svelte || !this.host) {
			return
		}
		this.__svelte = new VideoInfoSvelte({
			target: this.host.getRootElement(),
			props: {
				vodPlayer: this.host,
				plugin: this
			}
		})
	}
}
