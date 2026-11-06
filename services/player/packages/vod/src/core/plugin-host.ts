import {
	CHROME_PLUGIN_NAMES,
	createDefaultPlugins,
	createExtraPlugins,
	EXTRA_PLUGIN_NAMES,
	IIFE_WIDGET_PLUGIN_NAMES,
	SHOP_PLUGIN_NAMES
} from '@/core/plugins/registry'
import type Plugin from '@/core/plugins/plugin'
import type { VodPlayerOptions } from '@/core/options'
import type { VideoDetail } from '@/types/video'
import type VodPlayerCore from '@/core/vod-player-core'
import { loadVodExtras } from '@/core/plugins/extras-loader'
import { loadVodShop } from '@/core/plugins/shop-loader'
import { isWidgetRequested, needsExtras, needsShop } from '@/core/plugins/widget-needed'

/** 插件主机：创建、安装、按名取、卸载。Core 只编排，不 new 具体插件。 */
export class PluginHost {
	plugins: Record<string, Plugin> = {}
	private installedNames = new Set<string>()
	private extrasPromise?: Promise<void>
	private shopPromise?: Promise<void>
	private installLocks = new Map<string, Promise<void>>()
	private disposed = false

	createDefaults() {
		this.plugins = createDefaultPlugins()
	}

	needsExtras(options?: VodPlayerOptions, videoDetail?: VideoDetail) {
		return needsExtras(options, videoDetail)
	}

	needsShop(options?: VodPlayerOptions, videoDetail?: VideoDetail) {
		return needsShop(options, videoDetail)
	}

	async ensureExtras() {
		if (this.extrasPromise) {
			return this.extrasPromise
		}
		this.extrasPromise = loadVodExtras()
			.then((extras) => {
				if (this.disposed) {
					return
				}
				Object.assign(this.plugins, createExtraPlugins(extras.plugins))
			})
			.catch((error) => {
				this.extrasPromise = undefined
				console.error('[kingsway-player] extras satellite failed', error)
			})
		return this.extrasPromise
	}

	async ensureShop() {
		if (this.shopPromise) {
			return this.shopPromise
		}
		this.shopPromise = loadVodShop()
			.then((shop) => {
				if (this.disposed) {
					return
				}
				Object.assign(this.plugins, createExtraPlugins(shop.plugins))
			})
			.catch((error) => {
				this.shopPromise = undefined
				console.error('[kingsway-player] shop satellite failed', error)
			})
		return this.shopPromise
	}

	get<T extends Plugin>(name: string): T | undefined {
		return this.plugins[name] as T | undefined
	}

	isInstalled(name: string) {
		return this.installedNames.has(name)
	}

	async installChrome(core: VodPlayerCore, options: VodPlayerOptions, videoDetail?: VideoDetail) {
		await this.installNamed(CHROME_PLUGIN_NAMES, core, options, videoDetail)
	}

	async installIifeWidgets(core: VodPlayerCore, options: VodPlayerOptions, videoDetail?: VideoDetail) {
		await this.installNamed(IIFE_WIDGET_PLUGIN_NAMES, core, options, videoDetail)
	}

	async installDefaults(core: VodPlayerCore, options: VodPlayerOptions, videoDetail?: VideoDetail) {
		await this.installChrome(core, options, videoDetail)
		await this.installIifeWidgets(core, options, videoDetail)
	}

	async installExtras(core: VodPlayerCore, options: VodPlayerOptions, videoDetail?: VideoDetail) {
		const names = EXTRA_PLUGIN_NAMES.filter((name) => isWidgetRequested(name, options, videoDetail))
		await this.installNamed(names, core, options, videoDetail)
	}

	async installShop(core: VodPlayerCore, options: VodPlayerOptions, videoDetail?: VideoDetail) {
		const names = SHOP_PLUGIN_NAMES.filter((name) => isWidgetRequested(name, options, videoDetail))
		await this.installNamed(names, core, options, videoDetail)
	}

	async installAll(core: VodPlayerCore, options: VodPlayerOptions, videoDetail?: VideoDetail) {
		await this.installNamed(Object.keys(this.plugins), core, options, videoDetail)
	}

	private async installNamed(
		names: readonly string[],
		core: VodPlayerCore,
		options: VodPlayerOptions,
		videoDetail?: VideoDetail
	) {
		for (const pluginName of names) {
			if (this.disposed || core.isDestroyed()) {
				return
			}
			await this.installOne(pluginName, core, options, videoDetail)
		}
	}

	async installOne(name: string, core: VodPlayerCore, options?: VodPlayerOptions, videoDetail?: VideoDetail) {
		if (this.disposed || this.installedNames.has(name)) {
			return
		}
		const inflight = this.installLocks.get(name)
		if (inflight) {
			await inflight
			return
		}
		if (!this.plugins[name]) {
			return
		}
		const task = Promise.resolve(this.plugins[name].install(core, options!, videoDetail))
			.then(() => {
				if (this.disposed) {
					this.plugins[name]?.remove()
					return
				}
				this.installedNames.add(name)
			})
			.finally(() => {
				this.installLocks.delete(name)
			})
		this.installLocks.set(name, task)
		await task
	}

	removeAll() {
		this.disposed = true
		this.installedNames.forEach((pluginName) => {
			this.plugins[pluginName]?.remove()
		})
		this.installedNames.clear()
		this.installLocks.clear()
	}
}
