import { ControlTransition, ControlVisibilityType } from '@/control/types'
import {
	transformRemoteConfigToOptions,
	validateOptions,
	type VodPlayerOptions
} from '@/core/options'
import {
	appendGoogleVideoObjectScript,
	isPreInjectedEmbedGoogleSeo,
	removeEmbedVideoObjectScripts
} from '@/core/embed-google-seo'
import {
	hasPasswordVerifiedLocally,
	isPasswordProtectedVideoDetail,
	requestRemoteVideoDetail as fetchRemoteVideoDetail
} from '@/core/session'
import type { LanguageTrackItem } from '@/types'
import type { VideoDetail } from '@/types/video'
import { isMobile } from '@packages/utils/js'
import isNil from 'lodash-es/isNil'
import { get } from 'svelte/store'
import { formatLanguageTrack } from './utils/language-track'
import { recordWatchStartup } from './utils/watch-startup-timing'
import type VodPlayerCore from './vod-player-core'

/** 只依赖验密入口，避免与 password-flow 循环引用。 */
export type PasswordProtectedHandler = {
	enterProtected(core: VodPlayerCore, videoDetail: VideoDetail, options: VodPlayerOptions): void
}

/** 实例化前写 store / 校验 options，此时还没有 KPlayer。 */
export function prepareBeforeMount(core: VodPlayerCore, options?: VodPlayerOptions) {
	if (options?.autoPopoverPlayCheck && options?.videoDetail && isMobile && !options.popoverPlay) {
		const { width, height } = options.videoDetail.player
		if (width > height) {
			options.popoverPlay = true
		}
	}

	core.playerOptions = validateOptions(options)

	core.store.controlBarElem.set(options?.controlBarElem ?? [])
	core.store.controlBarVisibility.set(options?.controlBarVisibility ?? ControlVisibilityType.Hover)
	core.store.controlBarTransition.set(options?.controlBarTransition ?? ControlTransition.Fade)

	if (options?.isEmbed) {
		core.store.isEmbed.set(true)
	}

	core.store.layoutIsMobile.set(core.playerOptions.forceMobile ?? isMobile)
}

export function mergeRemoteOptions(remoteOptions: Partial<VodPlayerOptions>, options: VodPlayerOptions) {
	const overrideOptions: Partial<VodPlayerOptions> = { ...options }
	if (!overrideOptions.source) {
		delete overrideOptions.source
	}
	if (!overrideOptions.poster) {
		delete overrideOptions.poster
	}
	return validateOptions(Object.assign({}, remoteOptions, overrideOptions))
}

export function getLanguageTrackItem(core: VodPlayerCore, language: string): LanguageTrackItem | undefined {
	const languageTracks = get(core.store.languageTracks)
	return languageTracks.find((item) => item.language === language)
}

export async function requestRemoteVideoDetail(core: VodPlayerCore, videoId: string, options: VodPlayerOptions) {
	if (options.isSeoPage && options.seoPageLanguage) {
		core.store.seoPageLanguage.set(options.seoPageLanguage)
	}

	try {
		return await fetchRemoteVideoDetail(videoId, options)
	} catch (error) {
		const err = error as Error & { statusCode?: number; data?: unknown }
		if (!core.isDestroyed() && err.statusCode != null) {
			core.store.errorCode.set(err.statusCode)
			core.store.errorData.set(err.data)
		}
		throw error
	}
}

export function handleResolvedVideoDetail(
	core: VodPlayerCore,
	password: PasswordProtectedHandler,
	videoDetail: VideoDetail,
	options: VodPlayerOptions
) {
	if (core.isDestroyed()) {
		return
	}
	core.store.errorCode.set(undefined)
	core.store.errorData.set(undefined)
	if (isPasswordProtectedVideoDetail(videoDetail)) {
		password.enterProtected(core, videoDetail, options)
		return
	}
	applyVideoDetail(core, videoDetail, options)
}

export async function resolveOptions(core: VodPlayerCore, password: PasswordProtectedHandler, options?: VodPlayerOptions) {
	if (!options || (!options.vid && !options.videoDetail)) {
		return
	}

	const { vid } = options
	let videoDetail: VideoDetail

	if (
		options.videoDetail &&
		vid &&
		isPasswordProtectedVideoDetail(options.videoDetail) &&
		hasPasswordVerifiedLocally(vid)
	) {
		videoDetail = await requestRemoteVideoDetail(core, vid, options)
	} else if (options.videoDetail) {
		videoDetail = options.videoDetail
	} else if (options.getVideoDetail && vid) {
		videoDetail = await options.getVideoDetail(vid)
	} else {
		videoDetail = await requestRemoteVideoDetail(core, vid!, options)
	}
	if (core.isDestroyed()) {
		return
	}
	handleResolvedVideoDetail(core, password, videoDetail, options)
}

function applyGoogleSEO(core: VodPlayerCore, videoDetail: VideoDetail) {
	if (!get(core.store.isEmbed) || !videoDetail.googleSEOVideoObject) {
		return
	}

	const videoId = videoDetail.sourceVideoId
	if (isPreInjectedEmbedGoogleSeo(videoId)) {
		return
	}

	removeEmbedVideoObjectScripts(videoId)
	appendGoogleVideoObjectScript(videoDetail.googleSEOVideoObject)
}

export function applyVideoDetail(core: VodPlayerCore, videoDetail: VideoDetail, options: VodPlayerOptions) {
	if (core.isDestroyed() || !core.player) {
		return
	}
	if (
		core.playerOptions &&
		core.playerOptions.autoPopoverPlayCheck &&
		isMobile &&
		!core.playerOptions.popoverPlay &&
		videoDetail.player.width > videoDetail.player.height
	) {
		core.playerOptions.popoverPlay = true
		if (core.player?.store) {
			core.player.store.popoverPlay.set(true)
		}
	}

	core.store.token.set(videoDetail.accessToken ?? '')
	core.store.vipInfo.set(videoDetail.vipInfo)
	core.remoteConfig = videoDetail

	const mobileWatch = options.isSeoPage && !options.isEmbed && (options.forceMobile ?? isMobile)
	const watchQuery = mobileWatch ? new URLSearchParams(window.location.search) : undefined
	const preferLightStartup = Boolean(mobileWatch && watchQuery?.get('startupBaseline') !== '1')
	const remoteOptions = transformRemoteConfigToOptions(videoDetail, preferLightStartup)
	core.playerOptions = mergeRemoteOptions(remoteOptions, options)

	const { source, muted, volume, poster } = core.playerOptions
	const originalLanguage = videoDetail.player.originalLanguage
	if (!isPasswordProtectedVideoDetail(videoDetail) && videoDetail.player.srtUrls && originalLanguage) {
		const languageTracks: LanguageTrackItem[] = formatLanguageTrack(
			originalLanguage,
			source ?? '',
			videoDetail.player.srtUrls
		)

		let defaultLanguage = originalLanguage
		if (core.playerOptions.defaultLanguage) {
			const defaultIndex = languageTracks.findIndex(
				(item) => item.language === core.playerOptions?.defaultLanguage
			)
			if (defaultIndex !== -1) {
				defaultLanguage = languageTracks[defaultIndex].language
			}
		}

		core.store.languageTracks.set(languageTracks)
		core.store.currentLanguage.set(defaultLanguage)
	}

	if (source) {
		if (watchQuery?.get('startupDiagnostics') === '1') {
			const video = core.player!.getVideoElement()
			if (video) recordWatchStartup(video, source)
		}
		core.player!.source = source
	}
	if (!isNil(muted)) {
		core.player!.muted = muted
	}
	if (!isNil(volume)) {
		core.player!.volume = volume
	}
	if (!isNil(poster) && core.player) {
		core.player.poster = poster
	}

	if (videoDetail.resolutions && videoDetail.resolutions.length) {
		const sourceItem = videoDetail.resolutions[0]
		core.store.resultionWidth.set(sourceItem.width)
		core.store.resultionHeight.set(sourceItem.height)
		core.store.resultionProp.set(sourceItem.width / sourceItem.height)

		core.player!.sizeProp = sourceItem.width / sourceItem.height

		const rootElement = core.getRootElement()
		if (rootElement) {
			rootElement.setAttribute(
				'data-layout',
				sourceItem.width > sourceItem.height ? 'horizontal' : 'vertical'
			)
			// 嵌码带了 data-fixed-ratio 时保持外部比例，不用视频原始比例把容器撑高
			if (
				!core.playerOptions?.fixedRatio &&
				sourceItem.width > 0 &&
				sourceItem.height > 0
			) {
				rootElement.style.aspectRatio = `${sourceItem.width} / ${sourceItem.height}`
			}
		}
	}

	applyGoogleSEO(core, videoDetail)
}
