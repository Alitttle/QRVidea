import type { VodPlayerOptions } from '@/core/options'
import Plugin from '@/core/plugins/plugin'
import { resolveApiDomain } from '@/core/session'
import type VodPlayerCore from '@/core/vod-player-core'
import type { VideoDetail } from '@/types/video'
import request from '@packages/utils/js/request'
import { AntiRecordOverlay } from './overlay'
import { type MarqueeData, buildMarqueeValidateUrl, resolveAntiRecordMode } from './marquee-model'

export class AntiRecordPlugin extends Plugin {
	static name = 'anti-record'

	private overlay?: AntiRecordOverlay
	private disposed = false

	public install(vodPlayer: VodPlayerCore, options: VodPlayerOptions, videoDetail?: VideoDetail): void {
		const vid = options.vid || videoDetail?.sourceVideoId
		if (!vid || typeof window === 'undefined') {
			return
		}
		void this.load(vodPlayer, options, vid)
	}

	public remove(): void {
		this.disposed = true
		this.overlay?.destroy()
		this.overlay = undefined
	}

	private async load(vodPlayer: VodPlayerCore, options: VodPlayerOptions, vid: string) {
		try {
			const url = buildMarqueeValidateUrl({
				apiDomain: resolveApiDomain(options),
				vid,
				verificationcode: options.verificationcode,
				code: options.code
			})
			const data = (await request.get(url)) as MarqueeData
			if (this.disposed || resolveAntiRecordMode(data) === 'off') {
				return
			}
			if (options) {
				options.webPageFullScreen = true
			}
			const video = (vodPlayer.player?.getVideoElement?.() ?? null) as HTMLVideoElement | null
			this.overlay = new AntiRecordOverlay(vodPlayer.getRootElement(), video, data, vid)
			this.overlay.mount()
		} catch (error) {
			console.error('[kingsway-player] anti-record load failed', error)
		}
	}
}
