import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { resolve } from 'path'
import cssInjectedByJsPlugin from 'vite-plugin-css-injected-by-js'
import { analyzer } from 'vite-bundle-analyzer'

// https://vitejs.dev/config/
export default defineConfig(({ command }) => {
	const isDev = command === 'serve'
	return {
		server: {
			host: true,
			port: 28003,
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
					// drop_console: !isDev, // 生产环境移除 console
					// drop_debugger: true,
					// pure_funcs: isDev ? [] : ['console.log', 'console.info', 'console.debug'], // 移除特定 console 方法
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
				name: 'VideoListExtend',
				fileName: (format) => {
					if (format === 'es') {
						return 'video-widgets.js'
					}
					return 'video-widgets.min.js'
				}
			},
			rollupOptions: {
				output: [
					{
						format: 'es',
						dir: 'dist/esm',
						globals: {
							'@kingsway/vod-player': 'VodPlayer'
						}
					},
					{
						format: 'iife',
						dir: 'dist',
						name: 'VideoListExtend',
						// 外部化 @kingsway/vod-player，可减少 50-60% 体积
						// 运行时由 index.ts 自动检测并按需加载
						globals: {
							'@kingsway/vod-player': 'VodPlayer'
						}
					}
				],
				// 始终外部化；运行时由 index.ts 检测全局 VodPlayer，不存在则自动加载 CDN
				external: ['@kingsway/vod-player']
			}
		},
		resolve: {
			alias: {
				'@': resolve(__dirname, './src'),
				'@player': resolve(__dirname, '../player/src'),
				'@packages': resolve(__dirname, '..'),
				// 开发模式下直接引用源码
				// 注意：更具体的路径（@kingsway/player/css）必须在更通用的路径（@kingsway/player）之前
				...(isDev
					? {
							'@kingsway/player/css': resolve(__dirname, '../player/src/css/common.scss'),
							'@kingsway/player': resolve(__dirname, '../player/index.ts')
						}
					: {})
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
			analyzer({
				analyzerMode: 'static',
				openAnalyzer: false
			}),
			svelte({
				compilerOptions: {
					dev: isDev,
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
	}
})
