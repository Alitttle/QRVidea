/**
 * Swiper 相关类型定义
 */

/**
 * Swiper 实例接口
 */
export interface SwiperInstance {
	slideTo: (index: number) => void
	realIndex?: number
	activeIndex: number
}

/**
 * Swiper 元素接口
 */
export interface SwiperElement extends HTMLElement {
	swiper?: SwiperInstance
}

/**
 * 获取 Swiper 实例
 */
export function getSwiperInstance(el: HTMLElement | null): SwiperInstance | null {
	if (!el) {
		return null
	}
	const swiperEl = el as SwiperElement
	return swiperEl.swiper || null
}
