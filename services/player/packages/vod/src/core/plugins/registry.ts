import SwitchLanguagePlugin from '@/core/plugins/switch-language'
import type Plugin from '@/core/plugins/plugin'
import { AntiRecordPlugin } from '@/plugins/anti-record/anti-record'
import { DataReportPlugin } from '@/plugins/data-report/data-report'
import { ContextMenuPlugin } from '@/plugins/context-menu/context-menu'
import { ErrorPanelPlugin } from '@/plugins/error-panel'
import { FullscreenPlugin } from '@/plugins/fullscreen/fullscreen'
import { KeyboardPlugin } from '@/plugins/keyboard/keyboard'
import type { ExtraPluginCtor } from '@/core/plugins/extras-loader'
import { IIFE_WIDGET_CTORS } from '@/core/plugins/iife-widgets'
import { EXTRAS_WIDGET_NAMES, IIFE_WIDGET_NAMES, SHOP_WIDGET_NAMES } from '@/core/plugins/plugin-split'

type PluginCtor = (new () => Plugin) & { name: string }

/** 播放壳，永远主包。 */
export const CHROME_PLUGINS: PluginCtor[] = [
	SwitchLanguagePlugin,
	FullscreenPlugin,
	KeyboardPlugin,
	ErrorPanelPlugin,
	ContextMenuPlugin,
	DataReportPlugin,
	AntiRecordPlugin
]

export const CHROME_PLUGIN_NAMES = CHROME_PLUGINS.map((Ctor) => Ctor.name)

export const DEFAULT_VOD_PLUGINS: PluginCtor[] = [...CHROME_PLUGINS, ...IIFE_WIDGET_CTORS]

export const DEFAULT_PLUGIN_NAMES = DEFAULT_VOD_PLUGINS.map((Ctor) => Ctor.name)

export const IIFE_WIDGET_PLUGIN_NAMES = IIFE_WIDGET_NAMES as readonly string[]

export const EXTRA_PLUGIN_NAMES = EXTRAS_WIDGET_NAMES as readonly string[]

export const SHOP_PLUGIN_NAMES = SHOP_WIDGET_NAMES as readonly string[]

export function createDefaultPlugins(): Record<string, Plugin> {
	const plugins: Record<string, Plugin> = {}
	DEFAULT_VOD_PLUGINS.forEach((Ctor) => {
		plugins[Ctor.name] = new Ctor()
	})
	return plugins
}

export function createExtraPlugins(ctors: ExtraPluginCtor[]): Record<string, Plugin> {
	const plugins: Record<string, Plugin> = {}
	ctors.forEach((Ctor) => {
		plugins[Ctor.name] = new Ctor()
	})
	return plugins
}
