import { findLanguageConfig } from '@/common/utils/language-config'
import type { VodPlayerOptions } from '@/core/options'
import type { VideoDetail } from '@/types/video'
import request from '@packages/utils/js/request'

export const VIDEO_PASSWORD_REQUIRED_STATUS = 4008
export const PASSWORD_SUCCESS_STORAGE_PREFIX = 'password_success_'

export function resolveApiDomain(options?: Pick<VodPlayerOptions, 'apiDomain'>) {
	let domain = import.meta.env.VITE_API_DOMAIN as string
	if (typeof options?.apiDomain === 'string') {
		domain = options.apiDomain
	}
	return domain
}

export function resolveSessionLang(options?: VodPlayerOptions) {
	if (options?.isSeoPage && options.defaultLanguage) {
		const languageConfig = findLanguageConfig(options.defaultLanguage)
		if (languageConfig) {
			return languageConfig.internalAbbreviation
		}
	}
	return undefined
}

export function isPasswordProtectedVideoDetail(videoDetail?: VideoDetail) {
	return !!(videoDetail?.passwordRequired || videoDetail?.player?.passwordRequired)
}

function passwordStorageKey(videoId: string) {
	return `${PASSWORD_SUCCESS_STORAGE_PREFIX}${videoId}`
}

export function hasPasswordVerifiedLocally(videoId: string) {
	if (typeof window === 'undefined') {
		return false
	}
	return window.localStorage.getItem(passwordStorageKey(videoId)) === 'true'
}

export function markPasswordVerifiedLocally(videoId: string) {
	if (typeof window === 'undefined') {
		return
	}
	window.localStorage.setItem(passwordStorageKey(videoId), 'true')
}

export function clearPasswordVerifiedLocally(videoId: string) {
	if (typeof window === 'undefined') {
		return
	}
	window.localStorage.removeItem(passwordStorageKey(videoId))
}

export function buildVideoDetailUrl(
	videoId: string,
	options: VodPlayerOptions,
	noCache = false
) {
	const domain = resolveApiDomain(options)
	const lang = resolveSessionLang(options)
	if (noCache) {
		const basePath = '/vod/video-no-cache'
		return lang ? `${domain}${basePath}/${videoId}/${lang}` : `${domain}${basePath}/${videoId}`
	}

	const basePath = '/vod/video'
	return lang ? `${domain}${basePath}/${videoId}/${lang}.json` : `${domain}${basePath}/${videoId}.json`
}

export async function requestRemoteVideoDetail(videoId: string, options: VodPlayerOptions) {
	const reqUrl = buildVideoDetailUrl(videoId, options, hasPasswordVerifiedLocally(videoId))
	const res = (await request.get(reqUrl, {})) as {
		statusCode: number
		data: unknown
		message?: string
	}
	if (res.statusCode !== 200) {
		if (res.statusCode !== VIDEO_PASSWORD_REQUIRED_STATUS) {
			clearPasswordVerifiedLocally(videoId)
		}
		const error = new Error(`get video json error, code: ${res.statusCode}, message: ${res.message}`)
		;(error as Error & { statusCode: number; data: unknown }).statusCode = res.statusCode
		;(error as Error & { statusCode: number; data: unknown }).data = res.data
		throw error
	}
	const videoDetail = res.data as VideoDetail
	if (!hasPasswordVerifiedLocally(videoId)) {
		return videoDetail
	}
	return {
		...videoDetail,
		passwordRequired: false,
		player: {
			...(videoDetail.player || {}),
			passwordRequired: false
		}
	} as VideoDetail
}

export async function verifyRemoteVideoPassword(params: {
	apiDomain: string
	videoId: string
	password: string
	lang?: string
}) {
	const res = (await request.post(
		`${params.apiDomain}/vod/video/verify-password`,
		{
			videoId: params.videoId,
			password: params.password,
			lang: params.lang
		},
		{}
	)) as { statusCode: number; data: VideoDetail; message?: string }

	if (res.statusCode !== 200) {
		if (res.statusCode !== VIDEO_PASSWORD_REQUIRED_STATUS) {
			clearPasswordVerifiedLocally(params.videoId)
		}
		throw new Error(res.message || 'Password verification failed')
	}

	markPasswordVerifiedLocally(params.videoId)
	return {
		...res.data,
		passwordRequired: false,
		player: {
			...(res.data.player || {}),
			passwordRequired: false
		}
	} as VideoDetail
}
