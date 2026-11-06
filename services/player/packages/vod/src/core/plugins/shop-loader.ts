import type { ExtraPluginCtor, VodExtras } from '@/core/plugins/extras-loader'

const GLOBAL_KEY = '__KingswayVodShop'
const SCRIPT_KEY = '__KINGSWAY_PLAYER_SCRIPT__'

function resolveSatelliteUrl(): string {
	const base = (window as typeof window & { [SCRIPT_KEY]?: string })[SCRIPT_KEY]
	if (base) {
		return base.replace(/vod-player(?:\.min)?\.js(\?.*)?$/i, 'vod-player-shop.min.js$1')
	}
	try {
		return new URL('vod-player-shop.min.js', import.meta.url).href
	} catch {
		return 'vod-player-shop.min.js'
	}
}

function shopWindow() {
	return window as Window & { [GLOBAL_KEY]?: VodExtras }
}

function isLoadedShop(shop?: VodExtras): shop is VodExtras {
	return !!shop && Array.isArray(shop.plugins)
}

function loadScript(src: string): Promise<void> {
	return new Promise((resolve, reject) => {
		const existing = document.querySelector<HTMLScriptElement>('script[data-kingsway-shop]')
		if (existing) {
			if (isLoadedShop(shopWindow()[GLOBAL_KEY])) {
				resolve()
				return
			}
			if (existing.dataset.kingswayShopState === 'error') {
				existing.remove()
			} else if (existing.dataset.kingswayShopState === 'loaded') {
				reject(new Error('shop satellite loaded but plugins missing'))
				return
			} else {
				existing.addEventListener('load', () => resolve(), { once: true })
				existing.addEventListener('error', () => reject(new Error('shop satellite failed')), {
					once: true
				})
				return
			}
		}
		const script = document.createElement('script')
		script.src = src
		script.async = true
		script.dataset.kingswayShop = '1'
		script.onload = () => {
			script.dataset.kingswayShopState = 'loaded'
			resolve()
		}
		script.onerror = () => {
			script.dataset.kingswayShopState = 'error'
			script.remove()
			reject(new Error(`Failed to load ${src}`))
		}
		document.head.appendChild(script)
	})
}

let loading: Promise<VodExtras> | null = null

export function loadVodShop(): Promise<VodExtras> {
	const globalObj = shopWindow()
	if (isLoadedShop(globalObj[GLOBAL_KEY])) {
		return Promise.resolve(globalObj[GLOBAL_KEY])
	}
	if (loading) {
		return loading
	}

	loading = (async () => {
		try {
			if (import.meta.env.DEV) {
				const { SHOP_WIDGET_CTORS } = await import('@/core/plugins/shop-widgets')
				const shop: VodExtras = { plugins: SHOP_WIDGET_CTORS }
				globalObj[GLOBAL_KEY] = shop
				return shop
			}

			await loadScript(resolveSatelliteUrl())
			const shop = globalObj[GLOBAL_KEY]
			if (!isLoadedShop(shop)) {
				throw new Error('shop satellite loaded but plugins missing')
			}
			return shop
		} catch (error) {
			loading = null
			throw error
		}
	})()

	return loading
}

export type { ExtraPluginCtor }
