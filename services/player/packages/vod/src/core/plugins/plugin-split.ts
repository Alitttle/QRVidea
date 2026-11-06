/**
 * 业务挂件分包。完整说明见 packages/vod/PLUGIN-SPLIT.md。
 * 改这三个数组后存盘即可（dev/build 会生成 ctor 文件）；更新 dist 才需要重新 build。
 *
 * IIFE_WIDGET_NAMES    → vod-player.min.js（揭开前装）
 * EXTRAS_WIDGET_NAMES  → vod-player-extras.min.js（字幕 / 联系）
 * SHOP_WIDGET_NAMES    → vod-player-shop.min.js（Shopify / Super Action）
 */

export const IIFE_WIDGET_NAMES = [
	'inquiry-form',
	'whats-app',
	'social-share',
	'video-info',
	'branding-logo',
	'process-preview'
] as const

export const EXTRAS_WIDGET_NAMES = [
	'new-subtitle',
	'email',
	'telephone',
	'widget'
] as const

export const SHOP_WIDGET_NAMES = ['shopify-product-carousel', 'super-action'] as const

export type IifeWidgetName = (typeof IIFE_WIDGET_NAMES)[number]
export type ExtrasWidgetName = (typeof EXTRAS_WIDGET_NAMES)[number]
export type ShopWidgetName = (typeof SHOP_WIDGET_NAMES)[number]
export type WidgetName = IifeWidgetName | ExtrasWidgetName | ShopWidgetName

const extrasSet = new Set<string>(EXTRAS_WIDGET_NAMES)
const shopSet = new Set<string>(SHOP_WIDGET_NAMES)

export function isExtrasWidget(name: string) {
	return extrasSet.has(name)
}

export function isShopWidget(name: string) {
	return shopSet.has(name)
}

export function isSatelliteWidget(name: string) {
	return extrasSet.has(name) || shopSet.has(name)
}
