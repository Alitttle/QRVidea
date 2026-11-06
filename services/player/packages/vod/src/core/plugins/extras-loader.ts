import type Plugin from '@/core/plugins/plugin'

export type ExtraPluginCtor = (new () => Plugin) & { name: string }

export type VodExtras = {
	plugins: ExtraPluginCtor[]
}

const GLOBAL_KEY = '__KingswayVodExtras'
const SCRIPT_KEY = '__KINGSWAY_PLAYER_SCRIPT__'

function resolveSatelliteUrl(): string {
	const base = (window as typeof window & { [SCRIPT_KEY]?: string })[SCRIPT_KEY]
	if (base) {
		return base.replace(/vod-player(?:\.min)?\.js(\?.*)?$/i, 'vod-player-extras.min.js$1')
	}
	try {
		return new URL('vod-player-extras.min.js', import.meta.url).href
	} catch {
		return 'vod-player-extras.min.js'
	}
}

function extrasWindow() {
	return window as Window & { [GLOBAL_KEY]?: VodExtras }
}

function isLoadedExtras(extras?: VodExtras): extras is VodExtras {
	return !!extras && Array.isArray(extras.plugins)
}

function loadScript(src: string): Promise<void> {
	return new Promise((resolve, reject) => {
		const existing = document.querySelector<HTMLScriptElement>('script[data-kingsway-extras]')
		if (existing) {
			if (isLoadedExtras(extrasWindow()[GLOBAL_KEY])) {
				resolve()
				return
			}
			if (existing.dataset.kingswayExtrasState === 'error') {
				existing.remove()
			} else if (existing.dataset.kingswayExtrasState === 'loaded') {
				reject(new Error('extras satellite loaded but plugins missing'))
				return
			} else {
				existing.addEventListener('load', () => resolve(), { once: true })
				existing.addEventListener('error', () => reject(new Error('extras satellite failed')), {
					once: true
				})
				return
			}
		}
		const script = document.createElement('script')
		script.src = src
		script.async = true
		script.dataset.kingswayExtras = '1'
		script.onload = () => {
			script.dataset.kingswayExtrasState = 'loaded'
			resolve()
		}
		script.onerror = () => {
			script.dataset.kingswayExtrasState = 'error'
			script.remove()
			reject(new Error(`Failed to load ${src}`))
		}
		document.head.appendChild(script)
	})
}

let loading: Promise<VodExtras> | null = null

export function loadVodExtras(): Promise<VodExtras> {
	const globalObj = extrasWindow()
	if (isLoadedExtras(globalObj[GLOBAL_KEY])) {
		return Promise.resolve(globalObj[GLOBAL_KEY])
	}
	if (loading) {
		return loading
	}

	loading = (async () => {
		try {
			if (import.meta.env.DEV) {
				const { EXTRAS_WIDGET_CTORS } = await import('@/core/plugins/extras-widgets')
				const extras: VodExtras = { plugins: EXTRAS_WIDGET_CTORS }
				globalObj[GLOBAL_KEY] = extras
				return extras
			}

			await loadScript(resolveSatelliteUrl())
			const extras = globalObj[GLOBAL_KEY]
			if (!isLoadedExtras(extras)) {
				throw new Error('extras satellite loaded but plugins missing')
			}
			return extras
		} catch (error) {
			loading = null
			throw error
		}
	})()

	return loading
}
