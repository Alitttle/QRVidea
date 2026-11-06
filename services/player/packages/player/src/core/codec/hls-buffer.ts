export type HlsBufferProfile = 'startup' | 'playing'

export type HlsForwardBuffer = {
	maxBufferLength: number
	maxMaxBufferLength: number
	maxBufferSize: number
}

/** 首屏 / 邻屏：只保开播所需的第一段，避免一上来拉 30–60s */
export const HLS_STARTUP_BUFFER: HlsForwardBuffer = {
	maxBufferLength: 6,
	maxMaxBufferLength: 12,
	maxBufferSize: 15 * 1000 * 1000
}

/** 正在播：向前约 20s，上限 30s，不再用官方长视频默认 30/600 */
export const HLS_PLAYING_BUFFER: HlsForwardBuffer = {
	maxBufferLength: 20,
	maxMaxBufferLength: 30,
	maxBufferSize: 25 * 1000 * 1000
}

export type HlsBufferTarget = HlsBufferProfile | Partial<HlsForwardBuffer>

export function resolveHlsForwardBuffer(
	target: HlsBufferTarget = 'startup',
	playingOverride?: Partial<HlsForwardBuffer>
): HlsForwardBuffer {
	if (target === 'startup') {
		return HLS_STARTUP_BUFFER
	}
	if (target === 'playing') {
		return {
			...HLS_PLAYING_BUFFER,
			...playingOverride
		}
	}
	return {
		...HLS_PLAYING_BUFFER,
		...target
	}
}

export function applyHlsForwardBuffer(
	hls: { config: { maxBufferLength: number; maxMaxBufferLength: number; maxBufferSize: number } },
	buffer: HlsForwardBuffer
) {
	hls.config.maxBufferLength = buffer.maxBufferLength
	hls.config.maxMaxBufferLength = buffer.maxMaxBufferLength
	hls.config.maxBufferSize = buffer.maxBufferSize
}
