/**
 * 防抖函数
 */
export function debounce<T extends (...args: any[]) => any>(
	func: T,
	wait: number
): (...args: Parameters<T>) => void {
	let timeout: ReturnType<typeof setTimeout> | null = null

	return function (this: any, ...args: Parameters<T>) {
		if (timeout) {
			clearTimeout(timeout)
		}
		timeout = setTimeout(() => {
			func.apply(this, args)
		}, wait)
	}
}

/**
 * 节流函数
 */
export function throttle<T extends (...args: any[]) => any>(
	func: T,
	wait: number
): (...args: Parameters<T>) => void {
	let lastCall = 0
	let timeout: ReturnType<typeof setTimeout> | null = null

	return function (this: any, ...args: Parameters<T>) {
		const now = Date.now()
		const timeSinceLastCall = now - lastCall

		if (timeSinceLastCall >= wait) {
			lastCall = now
			func.apply(this, args)
		} else {
			if (timeout) {
				clearTimeout(timeout)
			}
			timeout = setTimeout(() => {
				lastCall = Date.now()
				func.apply(this, args)
			}, wait - timeSinceLastCall)
		}
	}
}

