/**
 * 原生 HLS：Apple WebKit（iOS/iPadOS 微信钉钉、桌面 Safari）+ canPlayType。
 * 不扫机型、不信 Chrome 的 maybe。MSE 半成品 ManagedMediaSource 不当能播。
 */
export function isAppleWebKit(): boolean {
	return typeof navigator !== 'undefined' && navigator.vendor === 'Apple Computer, Inc.'
}

export function canPlayNativeHls(video?: HTMLVideoElement | null): boolean {
	if (!isAppleWebKit()) {
		return false
	}
	const probe = video ?? (typeof document !== 'undefined' ? document.createElement('video') : null)
	return !!probe?.canPlayType('application/vnd.apple.mpegurl')
}
