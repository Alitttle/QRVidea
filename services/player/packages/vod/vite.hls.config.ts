import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { resolve } from 'path'

export default defineConfig({
	build: {
		emptyOutDir: false,
		minify: 'terser',
		terserOptions: {
			compress: {
				drop_console: true,
				drop_debugger: true,
				pure_funcs: ['console.log', 'console.info', 'console.debug'],
				passes: 2
			},
			format: { comments: false }
		},
		lib: {
			entry: resolve(__dirname, '../player/src/hls-satellite.ts'),
			formats: ['iife'],
			name: '__KingswayHlsBundle',
			fileName: () => 'vod-player-hls.min.js'
		},
		rollupOptions: {
			output: {
				dir: 'dist',
				entryFileNames: 'vod-player-hls.min.js'
			}
		}
	},
	resolve: {
		alias: {
			'@player': resolve(__dirname, '../player/src'),
			'@packages': resolve(__dirname, '..')
		}
	},
	plugins: [
		svelte({
			compilerOptions: {
				dev: false,
				hydratable: false
			}
		})
	]
})
