import type { VodPlayerOptions } from '@/core/options'
import Plugin from '@/core/plugins/plugin'
import type VodPlayerCore from '@/core/vod-player-core'
import type { VideoDetail } from '@/types/video'
import type { SocialShareConfig } from './types'
import { createSocialShareStore } from './store'
import SocialShareSvelte from './svelte/social-share.svelte'
import { getWatchDomain, isCname } from '@/core/utils/domain'

const defaultSharePlatform = ['whatsapp', 'linkedIn', 'x', 'facebook', 'copyLink']

export class SocialSharePlugin extends Plugin {
	static name = 'social-share'

	public store = createSocialShareStore()

	private __svelte?: SocialShareSvelte
	private host?: VodPlayerCore
	private __videoDetail?: VideoDetail

	public install(
		vodPlayer: VodPlayerCore,
		options: VodPlayerOptions,
		videoDetail?: VideoDetail
	): void {
		this.__videoDetail = videoDetail

		this.host = vodPlayer
		this.setupConfig({
			shareEnabled:
				options.socialShare?.shareEnabled ?? videoDetail?.player.isOpenShareButton ?? false,
			sharePlatform: options.socialShare?.sharePlatform ?? videoDetail?.player.sharePlatform,
			getShareUrl: options.socialShare?.getShareUrl
		})
	}

	public setupConfig(config: Partial<SocialShareConfig> = {}) {
		this.store.shareEnabled.set(config.shareEnabled ?? false)
		this.store.sharePlatform.set(config.sharePlatform ?? defaultSharePlatform)

		let shareUrl = location.href
		if (config.getShareUrl) {
			shareUrl = config.getShareUrl()
		} else {
			let videoId = ''

			const watchDomain = getWatchDomain({
				cname: this.__videoDetail?.cname,
				cnameList: this.__videoDetail?.cnameList
			})

			if (this.__videoDetail) {
				videoId = this.__videoDetail.player.linkName || this.__videoDetail.sourceVideoId
			}

			if (watchDomain && videoId) {
				const suffix = [videoId]
				if (!isCname(watchDomain) && this.__videoDetail?.player.user?.userId) {
					suffix.unshift(this.__videoDetail.player.user.userId)
				}
				if (watchDomain.endsWith('/videos')) {
					shareUrl = `${watchDomain}/${suffix.join('/')}`
				} else {
					shareUrl = `${watchDomain}/videos/${suffix.join('/')}`
				}
			}
		}
		this.store.shareUrl.set(shareUrl)
		if (config.shareEnabled) {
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
		this.__svelte = new SocialShareSvelte({
			target: this.host.getRootElement(),
			props: {
				vodPlayer: this.host,
				plugin: this
			}
		})
	}
}
