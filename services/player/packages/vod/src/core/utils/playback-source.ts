import { isAbrMasterM3u8 } from '@packages/player/src/core/utils/m3u8'
import type { VideoDetail, VideoResolution } from '@/types/video'

export { isAbrMasterM3u8 }

/**
 * 选择播放入口：优先服务端生成的 ABR master
 */
function toM3u8Url(sourceVideoUrl?: string): string {
	if (!sourceVideoUrl) {
		return ''
	}
	if (sourceVideoUrl.endsWith('.m3u8')) {
		return sourceVideoUrl
	}
	let normalizedUrl = sourceVideoUrl
	if (normalizedUrl.includes('://video.kingswayvideo.com/')) {
		normalizedUrl = normalizedUrl.replace(
			'://video.kingswayvideo.com/',
			'://video-hls.kingswayvideo.com/'
		)
	}
	if (normalizedUrl.endsWith('.mp4')) {
		return `${normalizedUrl}/index.m3u8`
	}
	return ''
}

function preferM3u8(url?: string): string {
	if (!url) {
		return ''
	}
	return toM3u8Url(url) || url
}

export function selectPlaybackSource(remote: VideoDetail, preferLightStartup = false): string {
	const { masterM3u8Url, m3u8Url, sourceVideoUrl, resolutions } = remote
	const defaultSource = preferM3u8(m3u8Url) || preferM3u8(sourceVideoUrl)
	const lightweight = preferLightStartup && !isAbrMasterM3u8(defaultSource)
		&& !remote.player.srtUrls?.some(track => track.isHaveAudio)
		? selectLightweightRendition(resolutions, m3u8Url)
		: ''
	return (
		preferM3u8(masterM3u8Url) ||
		lightweight ||
		defaultSource ||
		preferM3u8(autoSelectVideoQuality(resolutions))
	)
}

/** Single-rendition VOD has no ABR. Prefer an existing 360p-class HLS rendition. */
function selectLightweightRendition(
	resolutions?: VideoResolution[],
	defaultM3u8Url?: string,
): string {
	if (!resolutions || resolutions.length < 2) return ''
	const original = resolutions.find(item => item.m3u8Url === defaultM3u8Url)
	if (original && original.height > 0 && original.height <= 480) return ''
	let selected: VideoResolution | undefined
	for (const item of resolutions) {
		if (!item.m3u8Url || !/\.m3u8(?:[?#]|$)/i.test(item.m3u8Url)
			|| !(item.width > 0 && item.height > 0 && item.height <= 480)) continue
		if (!selected || Math.abs(item.height - 360) < Math.abs(selected.height - 360)) {
			selected = item
		}
	}
	return selected?.m3u8Url || ''
}
function autoSelectVideoQuality(resolutions?: VideoResolution[]): string {
	if (!resolutions || resolutions.length === 0) {
		return ''
	}
	// 没有 ABR master 时默认 1080p（短边最接近 1080）
	const targetShortEdge = 1080
	const target = resolutions.reduce((prev, curr) => {
		const prevShort = Math.min(prev.width, prev.height)
		const currShort = Math.min(curr.width, curr.height)
		return Math.abs(currShort - targetShortEdge) < Math.abs(prevShort - targetShortEdge)
			? curr
			: prev
	})
	return target.m3u8Url || ''
}
