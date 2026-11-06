/** 嵌入容器宽度低于该值时，未锁 forceMobile 的实例切到移动端布局 */
export const LAYOUT_MOBILE_BREAKPOINT = 480

export function resolveLayoutIsMobile(params: {
	forceMobile?: boolean
	containerWidth?: number
	uaIsMobile: boolean
}): boolean {
	if (params.forceMobile === true) {
		return true
	}
	if (params.forceMobile === false) {
		return false
	}
	if (typeof params.containerWidth === 'number' && params.containerWidth > 0) {
		return params.containerWidth < LAYOUT_MOBILE_BREAKPOINT
	}
	return params.uaIsMobile
}
