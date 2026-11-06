import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'

const WIDGETS: Record<string, { spec: string; exp: string }> = {
	'inquiry-form': { spec: '@/plugins/inquiry-form/inquiry-form', exp: 'InquiryFormPlugin' },
	'social-share': { spec: '@/plugins/social-share/social-share', exp: 'SocialSharePlugin' },
	'new-subtitle': { spec: '@/plugins/subtitle/subtitle', exp: 'SubtitlePlugin' },
	'shopify-product-carousel': {
		spec: '@/plugins/shopify-product-carousel/shopify-product-carousel',
		exp: 'ShopifyProductCarouselPlugin'
	},
	'whats-app': { spec: '@/plugins/whats-app/whats-app', exp: 'WhatsAppPlugin' },
	email: { spec: '@/plugins/email/email', exp: 'EmailPlugin' },
	telephone: { spec: '@/plugins/telephone/telephone', exp: 'TelephonePlugin' },
	widget: { spec: '@/plugins/widget/widget', exp: 'WidgetPlugin' },
	'super-action': { spec: '@/plugins/super-action/super-action', exp: 'SuperActionPlugin' },
	'branding-logo': { spec: '@/plugins/branding-logo/branding-logo', exp: 'BrandingLogoPlugin' },
	'video-info': { spec: '@/plugins/video-info/video-info', exp: 'VideoInfoPlugin' },
	'process-preview': {
		spec: '@/plugins/process-preview/process-preview',
		exp: 'ProcessPreviewPlugin'
	}
}

function parseNames(src: string, exportName: string): string[] {
	const matched = src.match(
		new RegExp(`export const ${exportName}\\s*=\\s*\\[([\\s\\S]*?)\\]\\s*as const`)
	)
	if (!matched) {
		throw new Error(`[sync-widget-split] 找不到 ${exportName}`)
	}
	const names: string[] = []
	const nameRe = /'([^']+)'/g
	let item: RegExpExecArray | null
	while ((item = nameRe.exec(matched[1])) !== null) {
		names.push(item[1])
	}
	return names
}

function widgetOf(name: string) {
	const widget = WIDGETS[name]
	if (!widget) {
		throw new Error(`[sync-widget-split] 未知挂件名: ${name}`)
	}
	return widget
}

function renderFile(names: string[], exportName: string): string {
	const unknown = names.filter((name) => !WIDGETS[name])
	if (unknown.length) {
		throw new Error(`[sync-widget-split] 未知挂件名: ${unknown.join(', ')}`)
	}

	const lines = [
		'/* 由 plugin-split.ts 自动生成，不要手改。 */',
		"import type { ExtraPluginCtor } from '@/core/plugins/extras-loader'"
	]

	for (const name of names) {
		const widget = widgetOf(name)
		lines.push(`import { ${widget.exp} } from '${widget.spec}'`)
	}

	lines.push('')
	if (names.length === 0) {
		lines.push(`export const ${exportName}: ExtraPluginCtor[] = []`)
	} else {
		lines.push(`export const ${exportName}: ExtraPluginCtor[] = [`)
		for (const name of names) {
			lines.push(`	${widgetOf(name).exp},`)
		}
		lines.push(']')
	}
	lines.push('')

	return lines.join('\n')
}

export function syncWidgetSplitFromDisk(vodRoot: string) {
	const splitPath = resolve(vodRoot, 'src/core/plugins/plugin-split.ts')
	const src = readFileSync(splitPath, 'utf8')
	const iife = parseNames(src, 'IIFE_WIDGET_NAMES')
	const extras = parseNames(src, 'EXTRAS_WIDGET_NAMES')
	const shop = parseNames(src, 'SHOP_WIDGET_NAMES')
	const overlap = [
		...iife.filter((name) => extras.includes(name) || shop.includes(name)),
		...extras.filter((name) => shop.includes(name))
	]
	if (overlap.length) {
		throw new Error(`[sync-widget-split] 不能同时出现在多个名单: ${overlap.join(', ')}`)
	}
	const listed = new Set([...iife, ...extras, ...shop])
	const missing = Object.keys(WIDGETS).filter((name) => !listed.has(name))
	if (missing.length) {
		throw new Error(`[sync-widget-split] 名单漏了，会从播放器消失: ${missing.join(', ')}`)
	}

	const files: Array<[string, string, string]> = [
		[
			resolve(vodRoot, 'src/core/plugins/iife-widgets.ts'),
			'IIFE_WIDGET_CTORS',
			renderFile(iife, 'IIFE_WIDGET_CTORS')
		],
		[
			resolve(vodRoot, 'src/core/plugins/extras-widgets.ts'),
			'EXTRAS_WIDGET_CTORS',
			renderFile(extras, 'EXTRAS_WIDGET_CTORS')
		],
		[
			resolve(vodRoot, 'src/core/plugins/shop-widgets.ts'),
			'SHOP_WIDGET_CTORS',
			renderFile(shop, 'SHOP_WIDGET_CTORS')
		]
	]
	for (const [path, , next] of files) {
		let prev = ''
		try {
			prev = readFileSync(path, 'utf8')
		} catch {
			prev = ''
		}
		if (prev !== next) {
			writeFileSync(path, next)
		}
	}
}

export function syncWidgetSplitPlugin(vodRoot: string): Plugin {
	const run = () => syncWidgetSplitFromDisk(vodRoot)
	return {
		name: 'sync-widget-split',
		buildStart: run,
		configureServer: run,
		handleHotUpdate(ctx) {
			if (ctx.file.replace(/\\/g, '/').endsWith('/core/plugins/plugin-split.ts')) {
				run()
			}
		}
	}
}
