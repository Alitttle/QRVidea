import type { VodPlayerOptions } from '@/core/options'
import Plugin from '@/core/plugins/plugin'
import type VodPlayerCore from '@/core/vod-player-core'
import type { VideoDetail } from '@/types/video'
import { createShopifyProductCarouselStore } from './store'
import ShopifyProductCarouselSvelte from './svelte/shopify-product-carousel.svelte'
import type { ShopifyProduct } from '@/types/video'
import request from '@packages/utils/js/request'
import { get } from 'svelte/store'

export class ShopifyProductCarouselPlugin extends Plugin {
	static name = 'shopify-product-carousel'

	public store = createShopifyProductCarouselStore()

	private __svelte?: ShopifyProductCarouselSvelte
	private __vodPlayer?: VodPlayerCore
	private __apiDomain?: string
	private __videoId?: string
	private __loadingPromise?: Promise<void>

	public install(
		vodPlayer: VodPlayerCore,
		options: VodPlayerOptions,
		videoDetail?: VideoDetail
	): void {
		this.__vodPlayer = vodPlayer
		// 完全复用 videoId.json 接口的域名获取逻辑
		let domain = import.meta.env.VITE_API_DOMAIN
		if (typeof options.apiDomain === 'string') {
			domain = options.apiDomain
		}
		this.__apiDomain = domain

		this.__videoId = videoDetail?.sourceVideoId ?? options.vid

		// 支持 new VodPlayer 时直接注入商品列表（用于“编辑时实时预览”）
		const productList = options.shopifyProductList ?? videoDetail?.shopifyProductList
		if (productList?.list?.length) {
			this.setProductList(productList.list, productList.total)
		}
		this.ensureMounted()
	}

	/**
	 * 供外部实时更新商品列表（增删改/排序）
	 */
	public setProductList(list: ShopifyProduct[], total?: number) {
		const safeList = Array.isArray(list) ? list : []
		this.store.products.set(safeList)
		this.store.total.set(typeof total === 'number' ? total : safeList.length)
		this.store.isVisible.set(safeList.length > 0)

		// 防止 currentIndex 越界
		const idx = get(this.store.currentIndex)
		if (idx >= safeList.length) {
			this.store.currentIndex.set(Math.max(0, safeList.length - 1))
		}
		this.ensureMounted()
	}

	private ensureMounted() {
		if (this.__svelte || !this.__vodPlayer) {
			return
		}
		if (get(this.store.products).length === 0) {
			return
		}
		this.__svelte = new ShopifyProductCarouselSvelte({
			target: this.__vodPlayer.getRootElement(),
			props: {
				vodPlayer: this.__vodPlayer,
				plugin: this
			}
		})
	}

	/**
	 * 根据当前索引判断是否需要加载更多商品
	 * - 指示点按 5 个一组时，用户接近已加载列表尾部会触发预取
	 */
	public async loadMoreIfNeeded(currentIndex: number) {
		const total = get(this.store.total)
		const products = get(this.store.products)
		const loaded = products.length
		if (!total || loaded >= total) {
			return
		}
		if (!this.__videoId) {
			return
		}

		// 如果 apiDomain 是空的，尝试动态获取（可能 resolveOptions 已经完成）
		// 注意：即使 domain 是空字符串，也应该使用（videoId.json 就是这么用的，会生成相对路径）
		if (!this.__apiDomain && this.__vodPlayer) {
			let domain = import.meta.env.VITE_API_DOMAIN
			const playerOptions = this.__vodPlayer.playerOptions
			if (typeof playerOptions?.apiDomain === 'string') {
				domain = playerOptions.apiDomain
			}
			// 只要 domain 不是 undefined，就应该设置（包括空字符串）
			if (domain !== undefined) {
				this.__apiDomain = domain
			}
		}

		// 如果 apiDomain 还是 undefined，才返回（空字符串是可以的，会使用相对路径）
		if (this.__apiDomain === undefined) {
			return
		}

		const groupSize = 5
		const loadedGroups = Math.ceil(loaded / groupSize)
		const currentGroup0 = Math.floor(currentIndex / groupSize) // 0-based
		const lastLoadedGroup0 = Math.max(0, loadedGroups - 1)

		// 关键：不能用 total 分组去判断“倒数第二组”，否则会出现“没加载到那组就永远不触发”的死锁
		// 触发条件：只要用户接近“已加载列表”的尾部（最后 2 个以内），就立刻加载下一页
		const nearLoadedEnd = currentIndex >= Math.max(0, loaded - 7)

		// 额外兜底：用户在最后已加载分组内滑动，也应触发（例如 loaded=8 时处于第 2 组）
		const inLastLoadedGroup = currentGroup0 >= lastLoadedGroup0

		// 最后一页判断：如果上一次返回数量 < size，则认为后面大概率没有更多，避免重复请求
		const pageSize = get(this.store.pageSize) || 10
		const lastFetchCount = get(this.store.lastFetchCount)
		const canFetchMore = lastFetchCount === 0 || lastFetchCount === pageSize

		const shouldFetch = nearLoadedEnd && inLastLoadedGroup && canFetchMore
		if (!shouldFetch) {
			return
		}

		await this.__loadMore()
	}

	private async __loadMore() {
		if (get(this.store.isLoadingMore)) return
		if (this.__loadingPromise) return this.__loadingPromise
		if (!this.__videoId) return

		// 如果 install 时 apiDomain 是空的，尝试在 loadMore 时再次获取（可能 resolveOptions 已经完成）
		if (!this.__apiDomain && this.__vodPlayer) {
			let domain = import.meta.env.VITE_API_DOMAIN
			const playerOptions = this.__vodPlayer.playerOptions
			if (typeof playerOptions?.apiDomain === 'string') {
				domain = playerOptions.apiDomain
			}
			if (domain !== undefined) {
				this.__apiDomain = domain
			}
		}

		if (!this.__apiDomain) {
			console.error('[ShopifyProductCarousel][loadMore] apiDomain 为空，无法请求')
			return
		}

		this.store.isLoadingMore.set(true)
		const offset = get(this.store.products).length
		const size = get(this.store.pageSize) || 20
		const url = `${this.__apiDomain}/shopify/video-products-for-player`

		this.__loadingPromise = (async () => {
			try {
				const res: any = await request.get(url, {
					params: {
						videoId: this.__videoId,
						offset,
						size
					}
				})

				// 兼容不同响应格式：axios interceptor 已返回 response.data
				const payload = res?.data ?? res
				const list: ShopifyProduct[] =
					(payload?.list && Array.isArray(payload.list) ? payload.list : payload?.data?.list) ?? []
				const total: number | undefined =
					typeof payload?.total === 'number'
						? payload.total
						: typeof payload?.data?.total === 'number'
							? payload.data.total
							: undefined

				this.store.lastFetchCount.set(Array.isArray(list) ? list.length : 0)
				if (typeof total === 'number') {
					this.store.total.set(total)
				}

				if (Array.isArray(list) && list.length > 0) {
					const old = get(this.store.products)
					// 去重：以 product.id 为主，fallback shopifyProductId
					const seen = new Set<string>(old.map((p) => String(p?.id ?? p?.shopifyProductId)))
					const append = list.filter((p) => {
						const key = String(p?.id ?? p?.shopifyProductId)
						if (seen.has(key)) return false
						seen.add(key)
						return true
					})
					this.store.products.set([...old, ...append])
				}
			} catch (e) {
				console.error('[ShopifyProductCarousel] load more error', e)
			} finally {
				this.store.isLoadingMore.set(false)
				this.__loadingPromise = undefined
			}
		})()

		return this.__loadingPromise
	}

	public remove(): void {
		this.__svelte?.$destroy()
	}
}
