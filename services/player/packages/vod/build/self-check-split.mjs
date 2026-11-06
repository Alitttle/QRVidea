import { readFileSync, existsSync, statSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const ALL = [
	'inquiry-form',
	'social-share',
	'new-subtitle',
	'shopify-product-carousel',
	'whats-app',
	'email',
	'telephone',
	'widget',
	'super-action',
	'branding-logo',
	'video-info',
	'process-preview'
]

function parseNames(src, exportName) {
	const matched = src.match(new RegExp(`export const ${exportName}\\s*=\\s*\\[([\\s\\S]*?)\\]\\s*as const`))
	if (!matched) {
		throw new Error(`找不到 ${exportName}`)
	}
	return [...matched[1].matchAll(/'([^']+)'/g)].map((item) => item[1])
}

const split = readFileSync(resolve(root, 'src/core/plugins/plugin-split.ts'), 'utf8')
const iife = parseNames(split, 'IIFE_WIDGET_NAMES')
const extras = parseNames(split, 'EXTRAS_WIDGET_NAMES')
const shop = parseNames(split, 'SHOP_WIDGET_NAMES')
const listed = [...iife, ...extras, ...shop]
const overlap = listed.filter((name, index) => listed.indexOf(name) !== index)
const missing = ALL.filter((name) => !listed.includes(name))
const extra = listed.filter((name) => !ALL.includes(name))

if (overlap.length || missing.length || extra.length || listed.length !== ALL.length) {
	throw new Error(
		JSON.stringify({ overlap, missing, extra, listed }, null, 2)
	)
}

const needed = readFileSync(resolve(root, 'src/core/plugins/widget-needed.ts'), 'utf8')
if (needed.includes('options?.subtitle ||')) {
	throw new Error('字幕判断仍把整个 subtitle 对象当开')
}
if (!needed.includes('options?.subtitle?.subtitleEnabled')) {
	throw new Error('字幕判断缺少 subtitleEnabled')
}

const embed = readFileSync(resolve(root, 'src/embed/init-one-embed.ts'), 'utf8')
if (embed.includes('videoInfo')) {
	throw new Error('嵌码仍写死 videoInfo')
}

const checks = [
	['inquiry-form only', !extras.includes('inquiry-form') && !shop.includes('inquiry-form')],
	['video-info in iife', iife.includes('video-info') && iife.includes('branding-logo')],
	['process-preview in iife', iife.includes('process-preview')],
	['shop names', shop.includes('shopify-product-carousel') && shop.includes('super-action')],
	['subtitle extras', extras.includes('new-subtitle') && !extras.includes('process-preview')]
]
for (const [label, ok] of checks) {
	if (!ok) {
		throw new Error(`自检失败: ${label}`)
	}
}

console.log('split ok', { iife, extras, shop })

const distNames = [
	'vod-player.min.js',
	'vod-player-hls.min.js',
	'vod-player-extras.min.js',
	'vod-player-shop.min.js'
]
const distDir = resolve(root, 'dist')
if (existsSync(resolve(distDir, distNames[0]))) {
	for (const name of distNames) {
		const file = resolve(distDir, name)
		if (!existsSync(file)) {
			throw new Error(`缺少 dist/${name}`)
		}
		console.log(name, statSync(file).size)
	}
} else {
	console.log('dist 尚未构建，跳过体积检查')
}
