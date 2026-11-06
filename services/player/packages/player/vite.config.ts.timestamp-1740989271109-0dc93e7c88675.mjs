// vite.config.ts
import { defineConfig } from "file:///Users/lijunyu/Desktop/Polyv/Project/kingsway/kingsway-player/node_modules/.pnpm/vite@5.1.4_@types+node@20.11.24_sass@1.71.1_terser@5.28.1/node_modules/vite/dist/node/index.js";
import { svelte } from "file:///Users/lijunyu/Desktop/Polyv/Project/kingsway/kingsway-player/node_modules/.pnpm/@sveltejs+vite-plugin-svelte@3.0.2_svelte@4.2.12_vite@5.1.4_@types+node@20.11.24_sass@1.71.1_terser@5.28.1_/node_modules/@sveltejs/vite-plugin-svelte/src/index.js";
import { resolve } from "node:path";
import dts from "file:///Users/lijunyu/Desktop/Polyv/Project/kingsway/kingsway-player/node_modules/.pnpm/vite-plugin-dts@3.7.3_@types+node@20.11.24_rollup@4.12.0_typescript@5.3.3_vite@5.1.4_@types+n_sw4wzdrdqzkrghbsmj4lkh7vda/node_modules/vite-plugin-dts/dist/index.mjs";
var __vite_injected_original_dirname = "/Users/lijunyu/Desktop/Polyv/Project/kingsway/kingsway-player/packages/player";
var vite_config_default = defineConfig({
  server: {
    host: true,
    port: 5176,
    open: "./example/index.html"
  },
  build: {
    assetsInlineLimit: 0,
    minify: "terser",
    lib: {
      entry: "./index.ts",
      formats: ["es", "iife"],
      name: "KPlayer",
      fileName: (format) => {
        if (format === "es") {
          return "kplayer.js";
        }
        return "kplayer.min.js";
      }
    },
    rollupOptions: {
      output: [{
        format: "es",
        dir: "dist/esm",
        assetFileNames: (assetInfo) => {
          if (assetInfo.name === "style.css") {
            return "kplayer.css";
          }
          return assetInfo.name ?? "";
        }
      }, {
        format: "iife",
        dir: "dist",
        name: "KPlayer",
        assetFileNames: (assetInfo) => {
          if (assetInfo.name === "style.css") {
            return "kplayer.min.css";
          }
          return assetInfo.name ?? "";
        }
      }]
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
      use: "url-loader"
    }
  ],
  resolve: {
    alias: {
      "@player": resolve(__vite_injected_original_dirname, "src"),
      "@packages": resolve(__vite_injected_original_dirname, "..")
    },
    extensions: [".mjs", ".js", ".mts", ".ts", ".jsx", ".tsx", ".json", ".scss"]
  },
  plugins: [
    svelte(),
    dts({
      rollupTypes: true
    })
    // analyzer(),
  ]
});
export {
  vite_config_default as default
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsidml0ZS5jb25maWcudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbImNvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9kaXJuYW1lID0gXCIvVXNlcnMvbGlqdW55dS9EZXNrdG9wL1BvbHl2L1Byb2plY3Qva2luZ3N3YXkva2luZ3N3YXktcGxheWVyL3BhY2thZ2VzL3BsYXllclwiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9maWxlbmFtZSA9IFwiL1VzZXJzL2xpanVueXUvRGVza3RvcC9Qb2x5di9Qcm9qZWN0L2tpbmdzd2F5L2tpbmdzd2F5LXBsYXllci9wYWNrYWdlcy9wbGF5ZXIvdml0ZS5jb25maWcudHNcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfaW1wb3J0X21ldGFfdXJsID0gXCJmaWxlOi8vL1VzZXJzL2xpanVueXUvRGVza3RvcC9Qb2x5di9Qcm9qZWN0L2tpbmdzd2F5L2tpbmdzd2F5LXBsYXllci9wYWNrYWdlcy9wbGF5ZXIvdml0ZS5jb25maWcudHNcIjtpbXBvcnQgeyBkZWZpbmVDb25maWcgfSBmcm9tICd2aXRlJ1xuaW1wb3J0IHsgc3ZlbHRlIH0gZnJvbSAnQHN2ZWx0ZWpzL3ZpdGUtcGx1Z2luLXN2ZWx0ZSdcbmltcG9ydCB7IHJlc29sdmUgfSBmcm9tICdub2RlOnBhdGgnXG5pbXBvcnQgZHRzIGZyb20gJ3ZpdGUtcGx1Z2luLWR0cydcbi8vIGltcG9ydCB7IGFuYWx5emVyIH0gZnJvbSAndml0ZS1idW5kbGUtYW5hbHl6ZXInO1xuXG4vLyBodHRwczovL3ZpdGVqcy5kZXYvY29uZmlnL1xuZXhwb3J0IGRlZmF1bHQgZGVmaW5lQ29uZmlnKHtcbiAgc2VydmVyOiB7XG4gICAgaG9zdDogdHJ1ZSxcbiAgICBwb3J0OiA1MTc2LFxuICAgIG9wZW46ICcuL2V4YW1wbGUvaW5kZXguaHRtbCdcbiAgfSxcbiAgYnVpbGQ6IHtcbiAgICBhc3NldHNJbmxpbmVMaW1pdDogMCxcbiAgICBtaW5pZnk6ICd0ZXJzZXInLFxuICAgIGxpYjoge1xuICAgICAgZW50cnk6ICcuL2luZGV4LnRzJyxcbiAgICAgIGZvcm1hdHM6IFsnZXMnLCAnaWlmZSddLFxuICAgICAgbmFtZTogJ0tQbGF5ZXInLFxuICAgICAgZmlsZU5hbWU6IChmb3JtYXQpID0+IHtcbiAgICAgICAgaWYgKGZvcm1hdCA9PT0gJ2VzJykge1xuICAgICAgICAgIHJldHVybiAna3BsYXllci5qcydcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gJ2twbGF5ZXIubWluLmpzJ1xuICAgICAgfVxuICAgIH0sXG4gICAgcm9sbHVwT3B0aW9uczoge1xuICAgICAgb3V0cHV0OiBbe1xuICAgICAgICBmb3JtYXQ6ICdlcycsXG4gICAgICAgIGRpcjogJ2Rpc3QvZXNtJyxcbiAgICAgICAgYXNzZXRGaWxlTmFtZXM6IChhc3NldEluZm8pID0+IHtcbiAgICAgICAgICBpZiAoYXNzZXRJbmZvLm5hbWUgPT09ICdzdHlsZS5jc3MnKSB7XG4gICAgICAgICAgICByZXR1cm4gJ2twbGF5ZXIuY3NzJ1xuICAgICAgICAgIH1cbiAgICAgICAgICByZXR1cm4gYXNzZXRJbmZvLm5hbWUgPz8gJydcbiAgICAgICAgfSxcbiAgICAgIH0sIHtcbiAgICAgICAgZm9ybWF0OiAnaWlmZScsXG4gICAgICAgIGRpcjogJ2Rpc3QnLFxuICAgICAgICBuYW1lOiAnS1BsYXllcicsXG4gICAgICAgIGFzc2V0RmlsZU5hbWVzOiAoYXNzZXRJbmZvKSA9PiB7XG4gICAgICAgICAgaWYgKGFzc2V0SW5mby5uYW1lID09PSAnc3R5bGUuY3NzJykge1xuICAgICAgICAgICAgcmV0dXJuICdrcGxheWVyLm1pbi5jc3MnXG4gICAgICAgICAgfVxuICAgICAgICAgIHJldHVybiBhc3NldEluZm8ubmFtZSA/PyAnJ1xuICAgICAgICB9LFxuICAgICAgfSxdLFxuICAgIH0sXG4gICAgdGVyc2VyT3B0aW9uczoge1xuICAgICAgZm9ybWF0OiB7XG4gICAgICAgIGNvbW1lbnRzOiBmYWxzZVxuICAgICAgfVxuICAgIH1cbiAgfSxcbiAgLy8gb3B0aW1pemVEZXBzOiB7XG4gIC8vICAgaW5jbHVkZTogWydmb250c291cmNlLSonXSxcbiAgLy8gfSxcbiAgcnVsZXM6IFtcbiAgICB7XG4gICAgICB0ZXN0OiAvXFwuKHdvZmZ8d29mZjJ8ZW90fHR0ZnxvdGYpJC8sXG4gICAgICB1c2U6ICd1cmwtbG9hZGVyJyxcbiAgICB9LFxuICBdLFxuICByZXNvbHZlOiB7XG4gICAgYWxpYXM6IHtcbiAgICAgICdAcGxheWVyJzogcmVzb2x2ZShfX2Rpcm5hbWUsICdzcmMnKSxcbiAgICAgICdAcGFja2FnZXMnOiByZXNvbHZlKF9fZGlybmFtZSwgJy4uJylcbiAgICB9LFxuICAgIGV4dGVuc2lvbnM6IFsnLm1qcycsICcuanMnLCAnLm10cycsICcudHMnLCAnLmpzeCcsICcudHN4JywgJy5qc29uJywgJy5zY3NzJ11cbiAgfSxcbiAgcGx1Z2luczogW1xuICAgIHN2ZWx0ZSgpLFxuICAgIGR0cyh7XG4gICAgICByb2xsdXBUeXBlczogdHJ1ZSxcbiAgICB9KSxcbiAgICAvLyBhbmFseXplcigpLFxuICBdXG59KVxuIl0sCiAgIm1hcHBpbmdzIjogIjtBQUF5WixTQUFTLG9CQUFvQjtBQUN0YixTQUFTLGNBQWM7QUFDdkIsU0FBUyxlQUFlO0FBQ3hCLE9BQU8sU0FBUztBQUhoQixJQUFNLG1DQUFtQztBQU96QyxJQUFPLHNCQUFRLGFBQWE7QUFBQSxFQUMxQixRQUFRO0FBQUEsSUFDTixNQUFNO0FBQUEsSUFDTixNQUFNO0FBQUEsSUFDTixNQUFNO0FBQUEsRUFDUjtBQUFBLEVBQ0EsT0FBTztBQUFBLElBQ0wsbUJBQW1CO0FBQUEsSUFDbkIsUUFBUTtBQUFBLElBQ1IsS0FBSztBQUFBLE1BQ0gsT0FBTztBQUFBLE1BQ1AsU0FBUyxDQUFDLE1BQU0sTUFBTTtBQUFBLE1BQ3RCLE1BQU07QUFBQSxNQUNOLFVBQVUsQ0FBQyxXQUFXO0FBQ3BCLFlBQUksV0FBVyxNQUFNO0FBQ25CLGlCQUFPO0FBQUEsUUFDVDtBQUNBLGVBQU87QUFBQSxNQUNUO0FBQUEsSUFDRjtBQUFBLElBQ0EsZUFBZTtBQUFBLE1BQ2IsUUFBUSxDQUFDO0FBQUEsUUFDUCxRQUFRO0FBQUEsUUFDUixLQUFLO0FBQUEsUUFDTCxnQkFBZ0IsQ0FBQyxjQUFjO0FBQzdCLGNBQUksVUFBVSxTQUFTLGFBQWE7QUFDbEMsbUJBQU87QUFBQSxVQUNUO0FBQ0EsaUJBQU8sVUFBVSxRQUFRO0FBQUEsUUFDM0I7QUFBQSxNQUNGLEdBQUc7QUFBQSxRQUNELFFBQVE7QUFBQSxRQUNSLEtBQUs7QUFBQSxRQUNMLE1BQU07QUFBQSxRQUNOLGdCQUFnQixDQUFDLGNBQWM7QUFDN0IsY0FBSSxVQUFVLFNBQVMsYUFBYTtBQUNsQyxtQkFBTztBQUFBLFVBQ1Q7QUFDQSxpQkFBTyxVQUFVLFFBQVE7QUFBQSxRQUMzQjtBQUFBLE1BQ0YsQ0FBRTtBQUFBLElBQ0o7QUFBQSxJQUNBLGVBQWU7QUFBQSxNQUNiLFFBQVE7QUFBQSxRQUNOLFVBQVU7QUFBQSxNQUNaO0FBQUEsSUFDRjtBQUFBLEVBQ0Y7QUFBQTtBQUFBO0FBQUE7QUFBQSxFQUlBLE9BQU87QUFBQSxJQUNMO0FBQUEsTUFDRSxNQUFNO0FBQUEsTUFDTixLQUFLO0FBQUEsSUFDUDtBQUFBLEVBQ0Y7QUFBQSxFQUNBLFNBQVM7QUFBQSxJQUNQLE9BQU87QUFBQSxNQUNMLFdBQVcsUUFBUSxrQ0FBVyxLQUFLO0FBQUEsTUFDbkMsYUFBYSxRQUFRLGtDQUFXLElBQUk7QUFBQSxJQUN0QztBQUFBLElBQ0EsWUFBWSxDQUFDLFFBQVEsT0FBTyxRQUFRLE9BQU8sUUFBUSxRQUFRLFNBQVMsT0FBTztBQUFBLEVBQzdFO0FBQUEsRUFDQSxTQUFTO0FBQUEsSUFDUCxPQUFPO0FBQUEsSUFDUCxJQUFJO0FBQUEsTUFDRixhQUFhO0FBQUEsSUFDZixDQUFDO0FBQUE7QUFBQSxFQUVIO0FBQ0YsQ0FBQzsiLAogICJuYW1lcyI6IFtdCn0K
