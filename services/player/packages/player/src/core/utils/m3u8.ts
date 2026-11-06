/** 是否为 ABR 多码率 master playlist */
export function isAbrMasterM3u8(path?: string): boolean {
	if (!path) {
		return false
	}
	return /\/master\.m3u8(\?|$)/.test(path)
}
