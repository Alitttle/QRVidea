import { tick } from 'svelte'
import { getSwiperInstance } from '@/common/utils/swiper-types'
import { PLAYER_CONFIG } from '@/common/utils/constants'

export interface SwiperControlsConfig {
	swiperEl: HTMLElement | null
	total: number
	initialIndex: number
	onLoadMore?: () => void
	preloadThreshold?: number
}

export interface SwiperControls {
	activeIndex: number
	prevDisabled: boolean
	nextDisabled: boolean
	handleSlideChange: (event: CustomEvent) => void
	toPrevSlide: () => void
	toNextSlide: () => void
	updateActiveIndex: (index: number) => void
	setSwiperEl: (el: HTMLElement | null) => void
	setTotal: (total: number) => void
}

export function createSwiperControls(config: SwiperControlsConfig): SwiperControls {
	let swiperEl: HTMLElement | null = config.swiperEl
	let activeIndex = config.initialIndex
	let total = config.total
	const preloadThreshold = config.preloadThreshold ?? PLAYER_CONFIG.preload.threshold

	function updateDisabledState(value = total) {
		return {
			prevDisabled: activeIndex <= 0,
			nextDisabled: activeIndex >= value - 1
		}
	}

	function updateActiveIndex(index: number) {
		activeIndex = index
	}

	async function handleSlideChange(event: CustomEvent) {
		const target = event.target as HTMLElement
		const swiper = getSwiperInstance(target)
		if (!swiper) {
			return
		}
		const realIndex = typeof swiper.realIndex === 'number' ? swiper.realIndex : swiper.activeIndex
		if (realIndex < 0 || realIndex >= total) {
			return
		}

		activeIndex = realIndex
		if (config.onLoadMore && total < realIndex + preloadThreshold) {
			await tick()
			config.onLoadMore?.()
		}
	}

	function slideTo(index: number) {
		const swiper = getSwiperInstance(swiperEl)
		if (swiper) {
			swiper.slideTo(index)
		}
	}

	function toPrevSlide() {
		if (activeIndex <= 0) return
		slideTo(activeIndex - 1)
	}

	function toNextSlide() {
		if (activeIndex >= total - 1) return
		slideTo(activeIndex + 1)
	}

	function setSwiperEl(el: HTMLElement | null) {
		swiperEl = el
	}

	function setTotal(value: number) {
		total = value
	}

	const initialState = updateDisabledState()

	return {
		activeIndex,
		prevDisabled: initialState.prevDisabled,
		nextDisabled: initialState.nextDisabled,
		handleSlideChange,
		toPrevSlide,
		toNextSlide,
		updateActiveIndex,
		setSwiperEl,
		setTotal
	}
}
