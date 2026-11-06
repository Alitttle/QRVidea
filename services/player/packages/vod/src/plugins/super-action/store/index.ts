import { get, writable } from 'svelte/store'
import type { ContentType, Shoppable, SuperActionType } from '../types'

export const getShoppable = () => {
	const id = writable(-1)
	const name = writable('')
	const description = writable('')
	const image = writable('')
	const link = writable('')
	const country = writable('US')
	const currencySymbol = writable('$')
	const price = writable(0)
	const productButtonText = writable('View Catalog')
	const buttonColor = writable('#5C00CB')
	const buttonTextColor = writable('#ffffff')
	const triggerText = writable('Click')
	const isClickShow = writable(false)
	const isAutoShow = writable(false)
	const autoShowTime = writable(5)
	const isLoopShow = writable(false)
	const loopShowTime = writable(20)

	return {
		id,
		name,
		description,
		image,
		link,
		country,
		currencySymbol,
		price,
		productButtonText,
		buttonColor,
		buttonTextColor,
		triggerText,
		isClickShow,
		isAutoShow,
		autoShowTime,
		isLoopShow,
		loopShowTime
	}
}

export function createSuperActionStore() {
	const isOpen = writable(false)
	const superActionType = writable<SuperActionType>('Shoppable')
	const buttonText = writable('')
	const buttonColor = writable('')
	const buttonTextColor = writable('')

	const isClickShow = writable(false)
	const isCompleteShow = writable(false)
	const isPauseShow = writable(false)
	const isPopShow = writable(false)
	const popTime = writable(0)

	const type = writable<ContentType>('text')
	const popupTitle = writable('')
	const description = writable('')
	const actionText = writable('')
	const actionUrl = writable('')
	const actionHtml = writable('')

	/** 商品配置 */
	const shoppable = writable(getShoppable())

	function setShoppable(newShoppable: Partial<Shoppable> | null) {
		if (!newShoppable) {
			return
		}
		const shoppableObj = get(shoppable)
		const props = Object.keys(newShoppable) as (keyof Shoppable)[]
		props.forEach((prop) => {
			if (prop in shoppableObj && newShoppable[prop] !== undefined) {
				// @ts-expect-error 类型断言
				shoppableObj[prop].set(newShoppable[prop])
			}
		})
	}

	return {
		isOpen,
		superActionType,
		buttonText,
		buttonColor,
		buttonTextColor,
		isClickShow,
		isCompleteShow,
		isPauseShow,
		isPopShow,
		popTime,
		type,
		popupTitle,
		description,
		actionText,
		actionUrl,
		actionHtml,
		shoppable,
		setShoppable
	}
}
