import type HlsCodec from './hls'

const GLOBAL_KEY = '__KingswayHlsCodec'
const SCRIPT_KEY = '__KINGSWAY_PLAYER_SCRIPT__'

export function isMseHlsSupported(): boolean {
	return typeof MediaSource !== 'undefined'
}

function resolveSatelliteUrl(): string {
	const base = (window as typeof window & { [SCRIPT_KEY]?: string })[SCRIPT_KEY]
	if (base) {
		return base.replace(/vod-player(?:\.min)?\.js(\?.*)?$/i, 'vod-player-hls.min.js$1')
	}
	try {
		return new URL('vod-player-hls.min.js', import.meta.url).href
	} catch {
		return 'vod-player-hls.min.js'
	}
}

function loadScript(src: string): Promise<void> {
	return new Promise((resolve, reject) => {
		const existing = document.querySelector('script[data-kingsway-hls]')
		if (existing) {
			if ((window as Window & { [GLOBAL_KEY]?: typeof HlsCodec })[GLOBAL_KEY]) {
				resolve()
				return
			}
			existing.addEventListener('load', () => resolve(), { once: true })
			existing.addEventListener('error', () => reject(new Error('HLS satellite failed')), { once: true })
			return
		}
		const script = document.createElement('script')
		script.src = src
		script.async = true
		script.dataset.kingswayHls = '1'
		script.onload = () => resolve()
		script.onerror = () => reject(new Error(`Failed to load ${src}`))
		document.head.appendChild(script)
	})
}

let loading: Promise<typeof HlsCodec> | null = null

export function loadHlsCodec(): Promise<typeof HlsCodec> {
	const globalObj = window as Window & { [GLOBAL_KEY]?: typeof HlsCodec }
	if (globalObj[GLOBAL_KEY]) {
		return Promise.resolve(globalObj[GLOBAL_KEY] as typeof HlsCodec)
	}
	if (loading) {
		return loading
	}

	loading = (async () => {
		if (import.meta.env.DEV) {
			const mod = await import('./hls')
			globalObj[GLOBAL_KEY] = mod.default
			return mod.default
		}

		await loadScript(resolveSatelliteUrl())
		const ctor = globalObj[GLOBAL_KEY]
		if (!ctor) {
			throw new Error('HLS satellite loaded but codec missing')
		}
		return ctor
	})()

	return loading
}
