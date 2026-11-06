function getLayoutResponse() {
	let layoutResponse = 'large'
	const width = document.documentElement.clientWidth
	if (width < 750) {
		layoutResponse = 'mini'
	} else if (width < 1280) {
		layoutResponse = 'middle'
	}
	return layoutResponse
}

export const browser = {
	versions: (function () {
		const u = navigator.userAgent
		return {
			trident: u.indexOf('Trident') > -1, //IE内核
			presto: u.indexOf('Presto') > -1, //opera内核
			webKit: u.indexOf('AppleWebKit') > -1, //苹果、谷歌内核
			gecko: u.indexOf('Gecko') > -1 && u.indexOf('KHTML') == -1, //火狐内核
			mobile: !!u.match(/AppleWebKit.*Mobile.*/) || u.indexOf('iPad') > -1, //是否为移动终端
			ios: !!u.match(/\(i[^;]+;( U;)? CPU.+Mac OS X/), //ios终端
			android: u.indexOf('Android') > -1 || u.indexOf('Linux') > -1, //android终端或者uc浏览器
			iPhone: u.indexOf('iPhone') > -1, //是否为iPhone或者QQHD浏览器
			iPad: u.indexOf('iPad') > -1, //是否iPad
			webApp: u.indexOf('Safari') == -1, //是否web应该程序
			mac: !!u.toLowerCase().match(/macintosh|mac os x/)
		}
	})()
}

/**
 * 获取 DOM 元素
 * @param selector 选择器或元素
 * @returns DOM 元素
 */
export function getElement(selector: string | HTMLElement): HTMLElement {
	if (typeof selector === 'string') {
		const element = document.querySelector(selector)
		if (!element) {
			throw new Error(`找不到元素: ${selector}`)
		}
		return element as HTMLElement
	}
	return selector
}

/**
 * 判断是否为移动端
 */
export function isMobile(): boolean {
	return browser.versions.mobile || getLayoutResponse() === 'mini'
}

/**
 * 防抖函数
 */
export function debounce<T extends (...args: any[]) => any>(
	func: T,
	wait: number
): (...args: Parameters<T>) => void {
	let timeout: ReturnType<typeof setTimeout> | null = null

	return function executedFunction(...args: Parameters<T>) {
		const later = () => {
			timeout = null
			func(...args)
		}

		if (timeout) {
			clearTimeout(timeout)
		}
		timeout = setTimeout(later, wait)
	}
}

/**
 * 节流函数
 */
export function throttle<T extends (...args: any[]) => any>(
	func: T,
	limit: number
): (...args: Parameters<T>) => void {
	let inThrottle: boolean

	return function executedFunction(...args: Parameters<T>) {
		if (!inThrottle) {
			func(...args)
			inThrottle = true
			setTimeout(() => (inThrottle = false), limit)
		}
	}
}
