import { isAbrMasterM3u8 } from '@player/core/utils/m3u8'
import { isMseHlsSupported } from './hls-loader'
import { canPlayNativeHls } from './native-hls'

export type VideoPathKind = 'original' | 'native-hls' | 'mse-hls'
export { canPlayNativeHls } from './native-hls'

export function resolveVideoPathKind(path: string, video?: HTMLVideoElement | null): VideoPathKind {
	if (!/\.m3u8(\?|#|$)/i.test(path)) {
		return 'original'
	}
	if (canPlayNativeHls(video)) {
		return 'native-hls'
	}
	if (isAbrMasterM3u8(path) && isMseHlsSupported()) {
		return 'mse-hls'
	}
	if (isMseHlsSupported()) {
		return 'mse-hls'
	}
	return 'original'
}
