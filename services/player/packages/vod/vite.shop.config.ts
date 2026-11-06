import { syncWidgetSplitPlugin } from './build/sync-widget-split'
import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { resolve } from 'path'
import cssInjectedByJsPlugin from 'vite-plugin-css-injected-by-js'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
	build: {
		emptyOutDir: false,
		minify: 'terser',
		terserOptions: {
			compress: {
				drop_console: true,
				drop_debugger: true,
				passes: 2
			},
			format: { comments: false }
		},
		lib: {
			entry: resolve(__dirname, './src/shop-satellite.ts'),
			formats: ['iife'],
			name: '__KingswayVodShopBundle',
			fileName: () => 'vod-player-shop.min.js'
		},
		rollupOptions: {
			output: {
				dir: 'dist',
				entryFileNames: 'vod-player-shop.min.js'
			}
		}
	},
	resolve: {
		alias: {
			'@': fileURLToPath(new URL('./src', import.meta.url)),
			'@packages': resolve(__dirname, '..')
		}
	},
	css: {
		preprocessorOptions: {
			scss: {
				additionalData: '@import "@/common/styles/mixins.scss";'
			}
		}
	},
	plugins: [
		syncWidgetSplitPlugin(__dirname),
		svelte({
			compilerOptions: {
				dev: false,
				hydratable: false
			}
		}),
		cssInjectedByJsPlugin()
	]
})
