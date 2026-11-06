import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { resolve } from 'node:path'
import dts from 'vite-plugin-dts'
// import { analyzer } from 'vite-bundle-analyzer';

// https://vitejs.dev/config/
export default defineConfig({
  server: {
    host: true,
    port: 5176,
    open: './example/index.html'
  },
  build: {
    assetsInlineLimit: 0,
    minify: 'terser',
    lib: {
      entry: './index.ts',
      formats: ['es', 'iife'],
      name: 'KPlayer',
      fileName: (format) => {
        if (format === 'es') {
          return 'kplayer.js'
        }
        return 'kplayer.min.js'
      }
    },
    rollupOptions: {
      output: [{
        format: 'es',
        dir: 'dist/esm',
        assetFileNames: (assetInfo) => {
          if (assetInfo.name === 'style.css') {
            return 'kplayer.css'
          }
          return assetInfo.name ?? ''
        },
      }, {
        format: 'iife',
        dir: 'dist',
        name: 'KPlayer',
        assetFileNames: (assetInfo) => {
          if (assetInfo.name === 'style.css') {
            return 'kplayer.min.css'
          }
          return assetInfo.name ?? ''
        },
      },],
    },
    terserOptions: {
      format: {
        comments: false
      }
    }
  },
  // optimizeDeps: {
  //   include: ['fontsource-*'],
  // },
  rules: [
    {
      test: /\.(woff|woff2|eot|ttf|otf)$/,
      use: 'url-loader',
    },
  ],
  resolve: {
    alias: {
      '@player': resolve(__dirname, 'src'),
      '@packages': resolve(__dirname, '..')
    },
    extensions: ['.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json', '.scss']
  },
  plugins: [
    svelte(),
    dts({
      rollupTypes: true,
    }),
    // analyzer(),
  ]
})
