import type { VodPlayerOptions } from '@/core/options'
import VideoPasswordPanelSvelte from '@/core/svelte/video-password-panel.svelte'
import {
	VIDEO_PASSWORD_REQUIRED_STATUS,
	clearPasswordVerifiedLocally,
	resolveSessionLang,
	verifyRemoteVideoPassword
} from '@/core/session'
import type { VideoDetail } from '@/types/video'
import type VodPlayerCore from './vod-player-core'

/** 4008 密码面板与验密请求。验密成功后的 extras / install 仍由 Core 编排。 */
export class PasswordFlow {
	private panel?: VideoPasswordPanelSvelte

	get isOpen() {
		return !!this.panel
	}

	mount(core: VodPlayerCore) {
		if (this.panel || core.isDestroyed() || !core.player) {
			return
		}
		this.panel = new VideoPasswordPanelSvelte({
			target: core.getRootElement(),
			props: {
				vodPlayer: core
			}
		})
	}

	remove() {
		this.panel?.$destroy()
		this.panel = undefined
	}

	enterProtected(core: VodPlayerCore, videoDetail: VideoDetail, options: VodPlayerOptions) {
		if (core.isDestroyed()) {
			return
		}
		const videoId = options.vid
		if (videoId) {
			clearPasswordVerifiedLocally(videoId)
		}
		core.store.languageTracks.set([])
		core.store.currentLanguage.set('')
		core.store.errorCode.set(VIDEO_PASSWORD_REQUIRED_STATUS)
		core.store.errorData.set({ videoId: videoDetail.sourceVideoId || videoId })
		this.mount(core)
	}

	async fetchVerifiedDetail(core: VodPlayerCore, password: string) {
		const options = core.playerOptions
		const videoId = options?.vid
		if (!options || !videoId) {
			throw new Error('Video id is missing')
		}

		const passwordValue = password.trim()
		if (!passwordValue) {
			throw new Error('Please enter the access code')
		}

		return verifyRemoteVideoPassword({
			apiDomain: core.getApiDomain(),
			videoId,
			password: passwordValue,
			lang: resolveSessionLang(options)
		})
	}
}
