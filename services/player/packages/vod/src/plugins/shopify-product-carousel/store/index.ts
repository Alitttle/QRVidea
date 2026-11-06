import { writable } from 'svelte/store'
import type { ShopifyProduct } from '@/types/video'

export function createShopifyProductCarouselStore() {
	const products = writable<ShopifyProduct[]>([])
	const currentIndex = writable(0)
	const isVisible = writable(false)
	// 分页/加载更多相关（用于前端预览与按需拉取更多商品）
	const total = writable<number | undefined>(undefined)
	const isLoadingMore = writable(false)
	const lastFetchCount = writable(0)
	const pageSize = writable(10)

	return {
		products,
		currentIndex,
		isVisible,
		total,
		isLoadingMore,
		lastFetchCount,
		pageSize
	}
}

