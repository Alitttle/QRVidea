<script lang="ts">
	import type VodPlayerCore from '@/core/vod-player-core'
	import type { ShopifyProductCarouselPlugin } from '../shopify-product-carousel'
	import { useAppendPlayer } from '@/hooks/use-player/use-append-player'
	import { get, writable } from 'svelte/store'
	import { onMount, onDestroy } from 'svelte'
	import type { ShopifyProduct } from '@/types/video'
	import { ControlTransition } from '@/control/types'
	import { objectToStyle } from '@/common/utils/utils'

	export let vodPlayer: VodPlayerCore
	export let plugin: ShopifyProductCarouselPlugin

	const { layoutIsMobile } = vodPlayer.store
	$: renderIsMobile = $layoutIsMobile
	const { appendToBottomLeftCard } = useAppendPlayer(vodPlayer)
	const { products, currentIndex, isVisible, total } = plugin.store
	const { controlBarShow, controlBarHeight, controlBarTransition } = vodPlayer.store

	let carouselRef: HTMLDivElement
	let containerRef: HTMLDivElement
	const carouselStyle = writable<Record<string, string>>({})

	// 动画相关
	let animationElements: Array<{ id: number; element: HTMLElement }> = []
	let animationIdCounter = 0

	// 判断当前域名是否是Shopify域名
	function isShopifyDomain(): boolean {
		const hostname = window.location.hostname
		return hostname.includes('.myshopify.com') || hostname.includes('myshopify.com')
	}

	// 从productUrl中提取Shopify店铺域名
	function getShopifyStoreDomain(productUrl: string): string | null {
		try {
			const url = new URL(productUrl)
			return url.hostname
		} catch {
			return null
		}
	}

	/**
	 * 构建带 videoId 参数的商品URL
	 * @param productUrl - 商品URL
	 * @returns 带 kswvid 参数的URL
	 */
	function buildProductUrlWithVideoId(productUrl: string): string {
		try {
			const url = new URL(productUrl)
			const videoId = vodPlayer.remoteConfig?.sourceVideoId
			if (videoId) {
				url.searchParams.set('kswvid', videoId)
			}
			console.log('url', url)
			return url.toString()
		} catch {
			// 如果URL解析失败，尝试手动拼接
			const videoId = vodPlayer.remoteConfig?.sourceVideoId
			if (videoId) {
				const separator = productUrl.includes('?') ? '&' : '?'
				return `${productUrl}${separator}kswvid=${videoId}`
			}
			return productUrl
		}
	}

	/**
	 * 获取购物车组件的 section ID
	 * 参考: https://shopify.dev/docs/api/ajax/section-rendering
	 */
	function getCartSectionIds(): string[] {
		const sectionArray: string[] = []
		const cartComponents = document.querySelectorAll('[data-section-id]')

		for (const cart of cartComponents) {
			if (sectionArray.length >= 5) {
				// Section Rendering API 最多支持 5 个 section
				break
			}
			const cartElement = cart as HTMLElement
			if (cartElement.dataset.sectionId) {
				sectionArray.push(cartElement.dataset.sectionId)
			}
		}

		return sectionArray
	}

	/**
	 * 更新购物车 section DOM
	 * 使用 Bundled Section Rendering 返回的 section HTML 更新页面
	 * 参考: https://shopify.dev/docs/api/ajax/reference/cart#bundled-section-rendering
	 *
	 * @param sections - 从 Cart API 响应中获取的 sections 对象
	 */
	function updateCartSectionsDOM(sections: Record<string, string | null>) {
		if (!sections || Object.keys(sections).length === 0) {
			return
		}

		// 更新每个 section
		for (const [sectionId, sectionHtml] of Object.entries(sections)) {
			// 检查 section 是否存在（如果不存在会返回 null）
			if (!sectionHtml) {
				console.warn(`Section ${sectionId} not found or failed to render`)
				continue
			}

			// 找到对应的 DOM 元素
			// Section wrapper 格式: <div id="shopify-section-{section-id}">
			const sectionElement = document.getElementById(`shopify-section-${sectionId}`)

			if (!sectionElement) {
				console.warn(`Section ${sectionId} not found in DOM`)
				continue
			}

			// 直接替换整个 section 元素
			// sectionHtml 已经是完整的 <div id="shopify-section-{section-id}">...</div>
			sectionElement.outerHTML = sectionHtml
		}
	}

	// 添加到购物车
	/**
	 * 创建 +1 动画效果
	 * 从按钮位置向上移动，由大到小，由深到浅
	 */
	function createAddAnimation(buttonElement: HTMLElement) {
		const id = animationIdCounter++
		const rect = buttonElement.getBoundingClientRect()

		// 创建动画元素
		const animElement = document.createElement('div')
		animElement.className = 'kwplayer-shopify-product-carousel__add-animation'
		animElement.textContent = '+1'

		// 初始状态：在按钮中心位置，正常大小，完全不透明
		const startX = rect.left + rect.width / 2
		const startY = rect.top + rect.height / 2

		animElement.style.position = 'fixed'
		animElement.style.left = `${startX}px`
		animElement.style.top = `${startY}px`
		animElement.style.transform = 'translate(-50%, -50%) scale(1)'
		animElement.style.opacity = '1'
		animElement.style.pointerEvents = 'none'
		animElement.style.zIndex = '999999'

		document.body.appendChild(animElement)

		// 触发动画：向上移动，缩小，变透明
		requestAnimationFrame(() => {
			requestAnimationFrame(() => {
				animElement.style.transition = 'all 0.8s cubic-bezier(0.25, 0.46, 0.45, 0.94)'
				animElement.style.top = `${startY - 60}px` // 向上移动 60px
				animElement.style.transform = 'translate(-50%, -50%) scale(0.4)' // 由大到小
				animElement.style.opacity = '0' // 由深到浅
			})
		})

		// 动画结束后移除元素
		setTimeout(() => {
			if (animElement.parentNode) {
				animElement.parentNode.removeChild(animElement)
			}
			animationElements = animationElements.filter((item) => item.id !== id)
		}, 900)

		animationElements.push({ id, element: animElement })
	}

	async function addToCart(product: ShopifyProduct, event?: Event) {
		// 阻止事件冒泡，防止触发容器的滑动事件
		if (event) {
			event.preventDefault()
			event.stopPropagation()
		}

		if (!product.variantId) {
			console.warn('Product variantId is missing, cannot add to cart')
			// 如果没有variantId，直接打开商品页面
			window.open(buildProductUrlWithVideoId(product.productUrl), '_blank')
			return
		}

		const storeDomain = getShopifyStoreDomain(product.productUrl)
		if (!storeDomain) {
			console.warn('Cannot determine Shopify store domain')
			window.open(buildProductUrlWithVideoId(product.productUrl), '_blank')
			return
		}

		// 判断是否是Shopify域名
		if (!isShopifyDomain()) {
			// 不在Shopify域名下，新开页面
			return window.open(buildProductUrlWithVideoId(product.productUrl), '_blank')
		}

		// 在Shopify域名下，调用购物车API
		try {
			// 创建 +1 动画效果
			if (event && event.target) {
				const buttonElement = (event.target as HTMLElement).closest('button')
				if (buttonElement) {
					createAddAnimation(buttonElement as HTMLElement)
				}
			}

			// 先获取购物车 section IDs（在添加商品之前）
			const sectionIds = getCartSectionIds()

			// 构建Form Data，参考Shopify的标准格式
			const formData = new FormData()
			formData.append('form_type', 'product')
			formData.append('utf8', '✓')
			formData.append('product-id', product.shopifyProductId)
			formData.append('id', product.variantId)
			formData.append('quantity', '1')

			// 使用 Bundled Section Rendering，在同一个请求中获取 section HTML
			// 参考: https://shopify.dev/docs/api/ajax/reference/cart#bundled-section-rendering
			if (sectionIds.length > 0) {
				// sections 参数可以是逗号分隔的字符串
				formData.append('sections', sectionIds.join(','))
			}

			const response = await fetch(`https://${storeDomain}/cart/add.js`, {
				method: 'POST',
				body: formData
			})

			const data = await response.json()

			if (!response.ok) {
				console.error('Failed to add to cart:', data)
				// 如果添加失败，打开商品页面
				return window.open(buildProductUrlWithVideoId(product.productUrl), '_blank')
			}

			// 从响应中获取渲染好的 sections 并更新 DOM
			// 响应格式: { ...data, sections: { "section-id": "<div>...</div>" } }
			if (data.sections && typeof data.sections === 'object') {
				updateCartSectionsDOM(data.sections)
			}
		} catch (error) {
			console.error('Error adding to cart:', error)
			// 出错时打开商品页面
			return window.open(buildProductUrlWithVideoId(product.productUrl), '_blank')
		}
	}

	// 计算商品轮播位置，参考 card-layer 的实现
	function computedCarouselPosition() {
		const _controlHeight = get(controlBarHeight)
		const style: Record<string, string> = {}
		if (get(controlBarShow)) {
			// 控制栏显示时，在控制栏上方
			style.bottom = `${_controlHeight}px`
		} else {
			// 控制栏隐藏时，仍然显示，调整位置
			if (get(controlBarTransition) === ControlTransition.Fade) {
				style.bottom = '12px'
			} else if (get(controlBarTransition) === ControlTransition.Move) {
				const diff = renderIsMobile ? 30 : 62
				style.bottom = `${_controlHeight - diff}px`
			}
		}
		carouselStyle.set(style)
	}

	// 使用响应式语句，添加到左下角卡片容器
	$: if ($isVisible && $products.length > 0 && carouselRef) {
		appendToBottomLeftCard(carouselRef)
	}

	// PC端全局鼠标事件监听
	function handleGlobalMouseMove(e: MouseEvent) {
		if (isDragging) {
			handleMouseMove(e)
		}
	}

	function handleGlobalMouseUp(e: MouseEvent) {
		if (isDragging) {
			handleEnd()
		}
	}

	// 监听控制栏状态变化，更新位置
	onMount(() => {
		computedCarouselPosition()
		controlBarShow.subscribe(computedCarouselPosition)
		controlBarHeight.subscribe(computedCarouselPosition)
		controlBarTransition.subscribe(computedCarouselPosition)

		console.log('[ShopifyProductCarousel][svelte] mounted', {
			initialLoaded: get(products).length,
			initialTotal: get(total)
		})
		// 硬订阅 currentIndex，确保每次切换都触发 loadMoreIfNeeded（避免纯响应式语句在某些场景不触发）
		const unsubscribeIndex = currentIndex.subscribe((idx) => {
			plugin.loadMoreIfNeeded(idx)
		})

		// PC端添加全局鼠标事件监听
		window.addEventListener('mousemove', handleGlobalMouseMove)
		window.addEventListener('mouseup', handleGlobalMouseUp)

		return () => {
			unsubscribeIndex()
		}
	})

	onDestroy(() => {
		// 清理全局事件监听
		window.removeEventListener('mousemove', handleGlobalMouseMove)
		window.removeEventListener('mouseup', handleGlobalMouseUp)
	})

	// 滑动相关
	let startX = 0
	let currentX = 0
	let isDragging = false
	let translateX = 0

	// 指示点分组相关（每组 5 个）
	const indicatorGroupSize = 5
	let indicatorGroupStart = 0
	let indicatorCount = 0
	let indicatorActiveIndex = 0

	function handleStart(e: TouchEvent | MouseEvent) {
		isDragging = true
		startX = 'touches' in e ? e.touches[0].clientX : e.clientX
		currentX = translateX
		// 禁用过渡动画，实现流畅拖拽
		if (containerRef) {
			containerRef.style.transition = 'none'
		}
		// 阻止默认行为，防止文本选择等
		if ('preventDefault' in e) {
			e.preventDefault()
		}
		// 阻止事件冒泡
		if ('stopPropagation' in e) {
			e.stopPropagation()
		}
	}

	function handleMove(e: TouchEvent | MouseEvent) {
		if (!isDragging || !containerRef) return
		const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX
		const deltaX = clientX - startX
		translateX = currentX + deltaX

		// 限制滑动范围
		const $products = get(products)
		const itemWidth = containerRef.offsetWidth
		const minTranslate = -(($products.length - 1) * itemWidth)
		const maxTranslate = 0
		translateX = Math.max(minTranslate, Math.min(maxTranslate, translateX))

		updateTransform()
		// 阻止默认行为和事件冒泡
		if ('preventDefault' in e) {
			e.preventDefault()
		}
		if ('stopPropagation' in e) {
			e.stopPropagation()
		}
	}

	function handleEnd() {
		if (!isDragging) return
		isDragging = false

		const $products = get(products)
		if ($products.length === 0 || !containerRef) return

		// 恢复过渡动画
		containerRef.style.transition = 'transform 0.3s ease-out'

		const itemWidth = containerRef.offsetWidth
		const threshold = itemWidth * 0.3
		const deltaX = translateX - currentX

		if (Math.abs(deltaX) > threshold) {
			if (deltaX < 0) {
				// 向左滑动，显示下一个
				const $currentIndex = get(currentIndex)
				if ($currentIndex < $products.length - 1) {
					currentIndex.set($currentIndex + 1)
					// 直接更新位置，不通过响应式语句
					goToProduct($currentIndex + 1)
				} else {
					// 已经在最后一个，回弹
					goToProduct($currentIndex)
				}
			} else {
				// 向右滑动，显示上一个
				const $currentIndex = get(currentIndex)
				if ($currentIndex > 0) {
					currentIndex.set($currentIndex - 1)
					// 直接更新位置，不通过响应式语句
					goToProduct($currentIndex - 1)
				} else {
					// 已经在第一个，回弹
					goToProduct($currentIndex)
				}
			}
		} else {
			// 回弹到当前位置
			goToProduct(get(currentIndex))
		}
	}

	function handleTouchStart(e: TouchEvent) {
		// 如果点击的是按钮，不触发滑动
		const target = e.target as HTMLElement
		if (target.closest('.kwplayer-shopify-product-carousel__add-btn')) {
			e.stopPropagation()
			return
		}
		handleStart(e)
	}

	function handleTouchMove(e: TouchEvent) {
		// 如果点击的是按钮，不触发滑动
		const target = e.target as HTMLElement
		if (target.closest('.kwplayer-shopify-product-carousel__add-btn')) {
			e.stopPropagation()
			return
		}
		handleMove(e)
	}

	function handleTouchEnd(e: TouchEvent) {
		// 如果点击的是按钮，不触发滑动
		const target = e.target as HTMLElement
		if (target.closest('.kwplayer-shopify-product-carousel__add-btn')) {
			e.stopPropagation()
			return
		}
		handleEnd()
	}

	function handleMouseDown(e: MouseEvent) {
		handleStart(e)
	}

	function handleMouseMove(e: MouseEvent) {
		handleMove(e)
	}

	function handleMouseUp() {
		handleEnd()
	}

	function handleMouseLeave() {
		if (isDragging) {
			handleEnd()
		}
	}

	function goToProduct(index: number) {
		if (!containerRef) return
		const itemWidth = containerRef.offsetWidth
		translateX = -index * itemWidth
		updateTransform()
	}

	function updateTransform() {
		if (containerRef) {
			containerRef.style.transform = `translateX(${translateX}px)`
		}
	}

	// 响应式更新商品位置（仅在非拖拽状态下）
	$: if (containerRef && get(products).length > 0 && !isDragging) {
		// 当索引变化时，更新位置（但不在拖拽时触发）
		goToProduct(get(currentIndex))
	}

	// currentIndex 变化时按需加载更多
	$: $currentIndex, $products, ($products.length > 0) && plugin.loadMoreIfNeeded($currentIndex)
	$: indicatorGroupStart = Math.floor($currentIndex / indicatorGroupSize) * indicatorGroupSize
	$: indicatorCount = Math.min(indicatorGroupSize, Math.max(0, $products.length - indicatorGroupStart))
	$: indicatorActiveIndex = $currentIndex - indicatorGroupStart
</script>

{#if $isVisible && $products.length > 0}
	<!-- Shopify Product Carousel: {$products.length} products -->
	<div
		class="kwplayer-shopify-product-carousel"
		class:kwplayer-shopify-product-carousel--mobile={renderIsMobile}
		bind:this={carouselRef}
		style={objectToStyle($carouselStyle)}
		role="region"
		aria-label="Product carousel"
	>
		<div
			class="kwplayer-shopify-product-carousel__container"
			bind:this={containerRef}
			role="button"
			tabindex="0"
			aria-label="Product carousel - swipe to navigate"
			on:touchstart={handleTouchStart}
			on:touchmove={handleTouchMove}
			on:touchend={handleTouchEnd}
			on:mousedown|stopPropagation={handleMouseDown}
			on:mousemove|stopPropagation={handleMouseMove}
			on:mouseup|stopPropagation={handleMouseUp}
			on:mouseleave={handleMouseLeave}
		>
			{#each $products as product (product.id)}
				<div class="kwplayer-shopify-product-carousel__item">
					<div class="kwplayer-shopify-product-carousel__image">
						<img src={product.imageUrl} alt={product.title} />
					</div>
					<div class="kwplayer-shopify-product-carousel__info">
						<div class="kwplayer-shopify-product-carousel__title">{product.title}</div>
						<div class="kwplayer-shopify-product-carousel__price">${product.price}</div>
					</div>
					<button
						class="kwplayer-shopify-product-carousel__add-btn"
						on:click={(e) => addToCart(product, e)}
						on:touchstart|stopPropagation={(e) => {
							// 移动端触摸事件处理
							e.stopPropagation()
						}}
						on:touchend|stopPropagation={(e) => {
							// 移动端触摸结束事件处理
							e.stopPropagation()
							addToCart(product, e)
						}}
						aria-label="Add to cart"
					>
						+
					</button>
				</div>
			{/each}
		</div>
		{#if $products.length > 1}
			<div class="kwplayer-shopify-product-carousel__indicators">
				{#each Array(indicatorCount) as _, index (index)}
					<button
						type="button"
						class="kwplayer-shopify-product-carousel__indicator"
						class:active={index === indicatorActiveIndex}
						aria-label="Go to product {index + 1}"
						on:click={() => {
							const targetIndex = indicatorGroupStart + index
							currentIndex.set(targetIndex)
							goToProduct(targetIndex)
						}}
					></button>
				{/each}
			</div>
		{/if}
	</div>
{/if}

<style global lang="scss">
	.kwplayer-shopify-product-carousel {
		position: absolute;
		left: 24px;
		width: calc(100% - 90px);
		max-width: 390px;
		overflow: hidden;
		transition: bottom 0.3s;
		z-index: 201; // 比 shoppable (200) 高，覆盖在上面
		cursor: grab;

		&__container {
			display: flex;
			transition: transform 0.3s ease-out;
			will-change: transform;
		}

		&__item {
			min-width: 100%;
			flex-shrink: 0;
			display: flex;
			align-items: center;
			gap: 12px;
			padding: 10px 12px;
			background: #ffffff;
			border-radius: 8px;
			box-sizing: border-box;
		}

		&__image {
			width: 60px;
			height: 60px;
			flex-shrink: 0;
			border-radius: 4px;
			overflow: hidden;
			background: #f5f5f5;

			img {
				width: 100%;
				height: 100%;
				object-fit: cover;
			}
		}

		&__info {
			flex: 1;
			display: flex;
			flex-direction: column;
			gap: 4px;
			min-width: 0;
		}

		&__title {
			color: #000;
			font-size: 14px;
			font-weight: 500;
			line-height: 1.4;
			overflow: hidden;
			text-overflow: ellipsis;
			display: -webkit-box;
			-webkit-line-clamp: 2;
			line-clamp: 2;
			-webkit-box-orient: vertical;
		}

		&__price {
			color: #000;
			font-size: 16px;
			font-weight: bold;
		}

		&__add-btn {
			width: 32px !important;
			height: 32px !important;
			flex-shrink: 0 !important;
			display: flex !important;
			align-items: center !important;
			justify-content: center !important;
			background: transparent !important;
			color: #000 !important;
			border: 1px solid #e0e0e0 !important	;
			border-radius: 4px !important;
			font-size: 20px !important;
			font-weight: 300 !important;
			line-height: 1 !important;
			cursor: pointer !important;
			transition: all 0.2s !important;
			position: relative !important;
			z-index: 10 !important; // 确保按钮在滑动容器之上

			&:hover {
				background: #f5f5f5 !important;
				border-color: #ccc !important;
			}

			&:active {
				background: #e8e8e8 !important;
			}
		}

		&__add-animation {
			font-size: 24px;
			font-weight: bold;
			color: black;
			text-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
			user-select: none;
			white-space: nowrap;
		}

		&__indicators {
			display: flex;
			justify-content: center;
			gap: 6px;
			margin-top: 8px;
		}

		&__indicator {
			width: 6px !important;
			height: 6px !important;
			border-radius: 50% !important;
			background: rgba(255, 255, 255, 0.4) !important;
			cursor: pointer !important;
			transition: background 0.2s !important;
			border: none !important;
			padding: 0 !important;

			&.active {
				background: rgba(255, 255, 255, 0.9) !important;
			}

			&:hover {
				background: rgba(255, 255, 255, 0.6) !important;
			}
		}

		// 移动端样式
		&--mobile {
			// reserved: allow overriding per mobile if needed
			.kwplayer-shopify-product-carousel__item {
				padding: 10px 12px;
			}
		}
	}
</style>
