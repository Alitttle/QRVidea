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

export function selectPlaybackSource(remote: VideoDetail): string {
	const { masterM3u8Url, m3u8Url, sourceVideoUrl, resolutions } = remote
	return (
		preferM3u8(masterM3u8Url) ||
		preferM3u8(m3u8Url) ||
		preferM3u8(sourceVideoUrl) ||
		preferM3u8(autoSelectVideoQuality(resolutions))
	)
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
