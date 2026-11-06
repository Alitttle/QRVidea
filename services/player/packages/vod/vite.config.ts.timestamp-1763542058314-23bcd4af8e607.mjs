// vite.config.ts
import { defineConfig } from "file:///C:/Users/long/Desktop/easy-fan/kingsway-player/node_modules/.pnpm/vite@5.1.4_@types+node@20.11.24_sass@1.71.1_terser@5.28.1/node_modules/vite/dist/node/index.js";
import { svelte } from "file:///C:/Users/long/Desktop/easy-fan/kingsway-player/node_modules/.pnpm/@sveltejs+vite-plugin-svelt_9e852af75485d37d55edf612b6b9d350/node_modules/@sveltejs/vite-plugin-svelte/src/index.js";
import { resolve } from "path";
import cssInjectedByJsPlugin from "file:///C:/Users/long/Desktop/easy-fan/kingsway-player/node_modules/.pnpm/vite-plugin-css-injected-by_0da0e3f5fb95006e704e237bc972931f/node_modules/vite-plugin-css-injected-by-js/dist/esm/index.js";
import { fileURLToPath, URL } from "node:url";
var __vite_injected_original_dirname = "C:\\Users\\long\\Desktop\\easy-fan\\kingsway-player\\packages\\vod";
var __vite_injected_original_import_meta_url = "file:///C:/Users/long/Desktop/easy-fan/kingsway-player/packages/vod/vite.config.ts";
var vite_config_default = defineConfig({
  server: {
    host: true,
    port: 28002,
    open: "./example/index.html",
    proxy: {
      "^/vod": {
        target: "http://test-api.kingswayvideo.com",
        changeOrigin: true,
        autoRewrite: true,
        headers: {
          Referer: "https://dev-qa-kingsway.igeeker.org/videos/"
        }
      },
      "https://video-hls.kingswayvideo.com": {
        target: "https://video-hls.kingswayvideo.com",
        changeOrigin: true,
        autoRewrite: true
      }
    }
  },
  build: {
    minify: "terser",
    lib: {
      entry: "./index.ts",
      formats: ["es", "iife"],
      name: "VodPlayer",
      fileName: (format) => {
        if (format === "es") {
          return "vod-player.js";
        }
        return "vod-player.min.js";
      }
    },
    rollupOptions: {
      output: [{
        format: "es",
        dir: "dist/esm"
      }, {
        format: "iife",
        dir: "dist",
        name: "VodPlayer"
      }]
    }
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", __vite_injected_original_import_meta_url)),
      "@player": resolve(__vite_injected_original_dirname, "../player/src"),
      "@packages": resolve(__vite_injected_original_dirname, "..")
    },
    extensions: [".mjs", ".js", ".mts", ".ts", ".jsx", ".tsx", ".json", ".scss"]
  },
  css: {
    preprocessorOptions: {
      scss: {
        additionalData: '@import "@/common/styles/mixins.scss";'
      }
    }
  },
  plugins: [
    // analyzer(),
    svelte({
      onwarn(warning, handler) {
        const ignoreCode = [
          "a11y-click-events-have-key-events",
          "a11y-no-static-element-interactions",
          "a11y-mouse-events-have-key-events"
        ];
        if (ignoreCode.includes(warning.code))
          return;
        handler && handler(warning);
      }
    }),
    cssInjectedByJsPlugin()
  ]
});
export {
  vite_config_default as default
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsidml0ZS5jb25maWcudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbImNvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9kaXJuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxsb25nXFxcXERlc2t0b3BcXFxcZWFzeS1mYW5cXFxca2luZ3N3YXktcGxheWVyXFxcXHBhY2thZ2VzXFxcXHZvZFwiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9maWxlbmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcbG9uZ1xcXFxEZXNrdG9wXFxcXGVhc3ktZmFuXFxcXGtpbmdzd2F5LXBsYXllclxcXFxwYWNrYWdlc1xcXFx2b2RcXFxcdml0ZS5jb25maWcudHNcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfaW1wb3J0X21ldGFfdXJsID0gXCJmaWxlOi8vL0M6L1VzZXJzL2xvbmcvRGVza3RvcC9lYXN5LWZhbi9raW5nc3dheS1wbGF5ZXIvcGFja2FnZXMvdm9kL3ZpdGUuY29uZmlnLnRzXCI7aW1wb3J0IHsgZGVmaW5lQ29uZmlnIH0gZnJvbSAndml0ZSdcclxuaW1wb3J0IHsgc3ZlbHRlIH0gZnJvbSAnQHN2ZWx0ZWpzL3ZpdGUtcGx1Z2luLXN2ZWx0ZSdcclxuaW1wb3J0IHsgcmVzb2x2ZSB9IGZyb20gJ3BhdGgnO1xyXG5pbXBvcnQgY3NzSW5qZWN0ZWRCeUpzUGx1Z2luIGZyb20gJ3ZpdGUtcGx1Z2luLWNzcy1pbmplY3RlZC1ieS1qcydcclxuaW1wb3J0IHsgZmlsZVVSTFRvUGF0aCwgVVJMIH0gZnJvbSAnbm9kZTp1cmwnO1xyXG4vLyBpbXBvcnQgeyBhbmFseXplciB9IGZyb20gJ3ZpdGUtYnVuZGxlLWFuYWx5emVyJztcclxuXHJcbi8vIGh0dHBzOi8vdml0ZWpzLmRldi9jb25maWcvXHJcbmV4cG9ydCBkZWZhdWx0IGRlZmluZUNvbmZpZyh7XHJcbiAgc2VydmVyOiB7XHJcbiAgICBob3N0OiB0cnVlLFxyXG4gICAgcG9ydDogMjgwMDIsXHJcbiAgICBvcGVuOiAnLi9leGFtcGxlL2luZGV4Lmh0bWwnLFxyXG4gICAgcHJveHk6IHtcclxuICAgICAgJ14vdm9kJzoge1xyXG4gICAgICAgIHRhcmdldDogJ2h0dHA6Ly90ZXN0LWFwaS5raW5nc3dheXZpZGVvLmNvbScsXHJcbiAgICAgICAgY2hhbmdlT3JpZ2luOiB0cnVlLFxyXG4gICAgICAgIGF1dG9SZXdyaXRlOiB0cnVlLFxyXG4gICAgICAgIGhlYWRlcnM6IHtcclxuICAgICAgICAgIFJlZmVyZXI6ICdodHRwczovL2Rldi1xYS1raW5nc3dheS5pZ2Vla2VyLm9yZy92aWRlb3MvJ1xyXG4gICAgICAgIH0sXHJcbiAgICAgIH0sXHJcbiAgICAgICdodHRwczovL3ZpZGVvLWhscy5raW5nc3dheXZpZGVvLmNvbSc6IHtcclxuICAgICAgICB0YXJnZXQ6ICdodHRwczovL3ZpZGVvLWhscy5raW5nc3dheXZpZGVvLmNvbScsXHJcbiAgICAgICAgY2hhbmdlT3JpZ2luOiB0cnVlLFxyXG4gICAgICAgIGF1dG9SZXdyaXRlOiB0cnVlLFxyXG4gICAgICB9LFxyXG4gICAgfVxyXG4gIH0sXHJcbiAgYnVpbGQ6IHtcclxuICAgIG1pbmlmeTogJ3RlcnNlcicsXHJcbiAgICBsaWI6IHtcclxuICAgICAgZW50cnk6ICcuL2luZGV4LnRzJyxcclxuICAgICAgZm9ybWF0czogWydlcycsICdpaWZlJ10sXHJcbiAgICAgIG5hbWU6ICdWb2RQbGF5ZXInLFxyXG4gICAgICBmaWxlTmFtZTogKGZvcm1hdCkgPT4ge1xyXG4gICAgICAgIGlmIChmb3JtYXQgPT09ICdlcycpIHtcclxuICAgICAgICAgIHJldHVybiAndm9kLXBsYXllci5qcydcclxuICAgICAgICB9XHJcbiAgICAgICAgcmV0dXJuICd2b2QtcGxheWVyLm1pbi5qcydcclxuICAgICAgfVxyXG4gICAgfSxcclxuICAgIHJvbGx1cE9wdGlvbnM6IHtcclxuICAgICAgb3V0cHV0OiBbe1xyXG4gICAgICAgIGZvcm1hdDogJ2VzJyxcclxuICAgICAgICBkaXI6ICdkaXN0L2VzbScsXHJcbiAgICAgIH0sIHtcclxuICAgICAgICBmb3JtYXQ6ICdpaWZlJyxcclxuICAgICAgICBkaXI6ICdkaXN0JyxcclxuICAgICAgICBuYW1lOiAnVm9kUGxheWVyJyxcclxuICAgICAgfV0sXHJcbiAgICB9XHJcbiAgfSxcclxuICByZXNvbHZlOiB7XHJcbiAgICBhbGlhczoge1xyXG4gICAgICAnQCc6IGZpbGVVUkxUb1BhdGgobmV3IFVSTCgnLi9zcmMnLCBpbXBvcnQubWV0YS51cmwpKSxcclxuICAgICAgJ0BwbGF5ZXInOiByZXNvbHZlKF9fZGlybmFtZSwgJy4uL3BsYXllci9zcmMnKSxcclxuICAgICAgJ0BwYWNrYWdlcyc6IHJlc29sdmUoX19kaXJuYW1lLCAnLi4nKVxyXG4gICAgfSxcclxuICAgIGV4dGVuc2lvbnM6IFsnLm1qcycsICcuanMnLCAnLm10cycsICcudHMnLCAnLmpzeCcsICcudHN4JywgJy5qc29uJywgJy5zY3NzJ11cclxuICB9LFxyXG4gIGNzczoge1xyXG4gICAgcHJlcHJvY2Vzc29yT3B0aW9uczoge1xyXG4gICAgICBzY3NzOiB7XHJcbiAgICAgICAgYWRkaXRpb25hbERhdGE6ICdAaW1wb3J0IFwiQC9jb21tb24vc3R5bGVzL21peGlucy5zY3NzXCI7J1xyXG4gICAgICB9LFxyXG4gICAgfSxcclxuICB9LFxyXG4gIHBsdWdpbnM6IFtcclxuICAgIC8vIGFuYWx5emVyKCksXHJcbiAgICBzdmVsdGUoe1xyXG4gICAgICBvbndhcm4od2FybmluZywgaGFuZGxlcikge1xyXG4gICAgICAgIGNvbnN0IGlnbm9yZUNvZGUgPSBbXHJcbiAgICAgICAgICAnYTExeS1jbGljay1ldmVudHMtaGF2ZS1rZXktZXZlbnRzJyxcclxuICAgICAgICAgICdhMTF5LW5vLXN0YXRpYy1lbGVtZW50LWludGVyYWN0aW9ucycsXHJcbiAgICAgICAgICAnYTExeS1tb3VzZS1ldmVudHMtaGF2ZS1rZXktZXZlbnRzJyxcclxuICAgICAgICBdXHJcbiAgICAgICAgaWYgKGlnbm9yZUNvZGUuaW5jbHVkZXMod2FybmluZy5jb2RlKSkgcmV0dXJuO1xyXG5cclxuICAgICAgICAvLyBsZXQgUm9sbHVwIGhhbmRsZSBhbGwgb3RoZXIgd2FybmluZ3Mgbm9ybWFsbHlcclxuICAgICAgICBoYW5kbGVyICYmIGhhbmRsZXIod2FybmluZyk7XHJcbiAgICAgIH1cclxuICAgIH0pLFxyXG4gICAgY3NzSW5qZWN0ZWRCeUpzUGx1Z2luKCksXHJcbiAgXVxyXG59KVxyXG4iXSwKICAibWFwcGluZ3MiOiAiO0FBQW1YLFNBQVMsb0JBQW9CO0FBQ2haLFNBQVMsY0FBYztBQUN2QixTQUFTLGVBQWU7QUFDeEIsT0FBTywyQkFBMkI7QUFDbEMsU0FBUyxlQUFlLFdBQVc7QUFKbkMsSUFBTSxtQ0FBbUM7QUFBb00sSUFBTSwyQ0FBMkM7QUFROVIsSUFBTyxzQkFBUSxhQUFhO0FBQUEsRUFDMUIsUUFBUTtBQUFBLElBQ04sTUFBTTtBQUFBLElBQ04sTUFBTTtBQUFBLElBQ04sTUFBTTtBQUFBLElBQ04sT0FBTztBQUFBLE1BQ0wsU0FBUztBQUFBLFFBQ1AsUUFBUTtBQUFBLFFBQ1IsY0FBYztBQUFBLFFBQ2QsYUFBYTtBQUFBLFFBQ2IsU0FBUztBQUFBLFVBQ1AsU0FBUztBQUFBLFFBQ1g7QUFBQSxNQUNGO0FBQUEsTUFDQSx1Q0FBdUM7QUFBQSxRQUNyQyxRQUFRO0FBQUEsUUFDUixjQUFjO0FBQUEsUUFDZCxhQUFhO0FBQUEsTUFDZjtBQUFBLElBQ0Y7QUFBQSxFQUNGO0FBQUEsRUFDQSxPQUFPO0FBQUEsSUFDTCxRQUFRO0FBQUEsSUFDUixLQUFLO0FBQUEsTUFDSCxPQUFPO0FBQUEsTUFDUCxTQUFTLENBQUMsTUFBTSxNQUFNO0FBQUEsTUFDdEIsTUFBTTtBQUFBLE1BQ04sVUFBVSxDQUFDLFdBQVc7QUFDcEIsWUFBSSxXQUFXLE1BQU07QUFDbkIsaUJBQU87QUFBQSxRQUNUO0FBQ0EsZUFBTztBQUFBLE1BQ1Q7QUFBQSxJQUNGO0FBQUEsSUFDQSxlQUFlO0FBQUEsTUFDYixRQUFRLENBQUM7QUFBQSxRQUNQLFFBQVE7QUFBQSxRQUNSLEtBQUs7QUFBQSxNQUNQLEdBQUc7QUFBQSxRQUNELFFBQVE7QUFBQSxRQUNSLEtBQUs7QUFBQSxRQUNMLE1BQU07QUFBQSxNQUNSLENBQUM7QUFBQSxJQUNIO0FBQUEsRUFDRjtBQUFBLEVBQ0EsU0FBUztBQUFBLElBQ1AsT0FBTztBQUFBLE1BQ0wsS0FBSyxjQUFjLElBQUksSUFBSSxTQUFTLHdDQUFlLENBQUM7QUFBQSxNQUNwRCxXQUFXLFFBQVEsa0NBQVcsZUFBZTtBQUFBLE1BQzdDLGFBQWEsUUFBUSxrQ0FBVyxJQUFJO0FBQUEsSUFDdEM7QUFBQSxJQUNBLFlBQVksQ0FBQyxRQUFRLE9BQU8sUUFBUSxPQUFPLFFBQVEsUUFBUSxTQUFTLE9BQU87QUFBQSxFQUM3RTtBQUFBLEVBQ0EsS0FBSztBQUFBLElBQ0gscUJBQXFCO0FBQUEsTUFDbkIsTUFBTTtBQUFBLFFBQ0osZ0JBQWdCO0FBQUEsTUFDbEI7QUFBQSxJQUNGO0FBQUEsRUFDRjtBQUFBLEVBQ0EsU0FBUztBQUFBO0FBQUEsSUFFUCxPQUFPO0FBQUEsTUFDTCxPQUFPLFNBQVMsU0FBUztBQUN2QixjQUFNLGFBQWE7QUFBQSxVQUNqQjtBQUFBLFVBQ0E7QUFBQSxVQUNBO0FBQUEsUUFDRjtBQUNBLFlBQUksV0FBVyxTQUFTLFFBQVEsSUFBSTtBQUFHO0FBR3ZDLG1CQUFXLFFBQVEsT0FBTztBQUFBLE1BQzVCO0FBQUEsSUFDRixDQUFDO0FBQUEsSUFDRCxzQkFBc0I7QUFBQSxFQUN4QjtBQUNGLENBQUM7IiwKICAibmFtZXMiOiBbXQp9Cg==
