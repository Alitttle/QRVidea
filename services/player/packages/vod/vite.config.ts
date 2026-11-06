import { syncWidgetSplitPlugin } from './build/sync-widget-split'
import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { resolve } from 'path'
import cssInjectedByJsPlugin from 'vite-plugin-css-injected-by-js'
import { analyzer } from 'vite-bundle-analyzer'
import { fileURLToPath, URL } from 'node:url'
import { version } from './package.json'

// https://vitejs.dev/config/
export default defineConfig({
	server: {
		host: true,
		port: 28002,
		open: './example/index.html',
		proxy: {
			'^/vod': {
				target: 'https://test-mexico.kingswayvideo.com',
				changeOrigin: true,
				autoRewrite: true,
				headers: {
					Referer: 'https://dev-qa-kingsway.igeeker.org/videos/'
				}
			},
			'https://video-hls.kingswayvideo.com': {
				target: 'https://video-hls.kingswayvideo.com',
				changeOrigin: true,
				autoRewrite: true
			}
		}
	},
	build: {
		minify: 'terser',
		sourcemap: false, // 生产环境不生成 sourcemap，减少体积
		terserOptions: {
			compress: {
				drop_console: true,
				drop_debugger: true,
				pure_funcs: ['console.log', 'console.info', 'console.debug'],
				passes: 2, // 多次压缩以获得更好的效果
				unsafe: true, // 启用不安全的优化
				unsafe_comps: true,
				unsafe_math: true,
				unsafe_methods: true
			},
			format: {
				comments: false // 移除注释
			},
			mangle: {
				safari10: true // 兼容 Safari 10
			}
		},
		lib: {
			entry: './index.ts',
			formats: ['es', 'iife'],
			name: 'VodPlayer',
			fileName: (format) => {
				if (format === 'es') {
					return 'vod-player.js'
				}
				return 'vod-player.min.js'
			}
		},
		rollupOptions: {
			output: [
				{
					format: 'es',
					dir: 'dist/esm'
				},
				{
					format: 'iife',
					dir: 'dist',
					name: 'VodPlayer',
					// 在 IIFE 格式下，确保 window.VodPlayer 直接指向默认导出
					// 如果 Rollup 创建了 { default: ..., TriggerMethod: ... } 结构，则提取 default
					footer: `if (typeof document !== 'undefined' && document.currentScript) { window.__KINGSWAY_PLAYER_SCRIPT__ = document.currentScript.src; } if (typeof window !== 'undefined' && window.VodPlayer && window.VodPlayer.default) { window.VodPlayer = window.VodPlayer.default; } try { globalThis.console.info('[kingsway-player]', ${JSON.stringify(version)}); } catch (e) {}`
				}
			]
		}
	},
	resolve: {
		alias: {
			'@': fileURLToPath(new URL('./src', import.meta.url)),
			'@player': resolve(__dirname, '../player/src'),
			'@kingsway/player/css': resolve(__dirname, '../player/dist/kplayer.min.css'),
			'@kingsway/player': resolve(__dirname, '../player/index.ts'),
			'@packages': resolve(__dirname, '..')
		},
		extensions: ['.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json', '.scss']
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
		...(process.env.ANALYZE === '1'
			? [
					analyzer({
						analyzerMode: 'static',
						openAnalyzer: false
					})
				]
			: []),
		svelte({
			compilerOptions: {
				dev: false,
				hydratable: false // 不是 SSR，不需要 hydration
			},
			onwarn(warning, handler) {
				const ignoreCode = [
					'a11y-click-events-have-key-events',
					'a11y-no-static-element-interactions',
					'a11y-mouse-events-have-key-events'
				]
				if (ignoreCode.includes(warning.code)) return

				// let Rollup handle all other warnings normally
				handler && handler(warning)
			}
		}),
		cssInjectedByJsPlugin()
	]
})
