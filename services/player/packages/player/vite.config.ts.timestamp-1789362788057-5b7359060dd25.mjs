// vite.config.ts
import { defineConfig } from "file:///C:/Users/long/Desktop/easy-fan/kingsway-1/kingsway-player/node_modules/.pnpm/vite@5.1.4_@types+node@20.11.24_sass@1.71.1_terser@5.28.1/node_modules/vite/dist/node/index.js";
import { svelte } from "file:///C:/Users/long/Desktop/easy-fan/kingsway-1/kingsway-player/node_modules/.pnpm/@sveltejs+vite-plugin-svelt_9e852af75485d37d55edf612b6b9d350/node_modules/@sveltejs/vite-plugin-svelte/src/index.js";
import { resolve } from "node:path";
import dts from "file:///C:/Users/long/Desktop/easy-fan/kingsway-1/kingsway-player/node_modules/.pnpm/vite-plugin-dts@3.7.3_@type_22981c702b4e21a7dd8648c821b1faec/node_modules/vite-plugin-dts/dist/index.mjs";
var __vite_injected_original_dirname = "C:\\Users\\long\\Desktop\\easy-fan\\kingsway-1\\kingsway-player\\packages\\player";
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsidml0ZS5jb25maWcudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbImNvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9kaXJuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxsb25nXFxcXERlc2t0b3BcXFxcZWFzeS1mYW5cXFxca2luZ3N3YXktMVxcXFxraW5nc3dheS1wbGF5ZXJcXFxccGFja2FnZXNcXFxccGxheWVyXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ZpbGVuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxsb25nXFxcXERlc2t0b3BcXFxcZWFzeS1mYW5cXFxca2luZ3N3YXktMVxcXFxraW5nc3dheS1wbGF5ZXJcXFxccGFja2FnZXNcXFxccGxheWVyXFxcXHZpdGUuY29uZmlnLnRzXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ltcG9ydF9tZXRhX3VybCA9IFwiZmlsZTovLy9DOi9Vc2Vycy9sb25nL0Rlc2t0b3AvZWFzeS1mYW4va2luZ3N3YXktMS9raW5nc3dheS1wbGF5ZXIvcGFja2FnZXMvcGxheWVyL3ZpdGUuY29uZmlnLnRzXCI7aW1wb3J0IHsgZGVmaW5lQ29uZmlnIH0gZnJvbSAndml0ZSdcclxuaW1wb3J0IHsgc3ZlbHRlIH0gZnJvbSAnQHN2ZWx0ZWpzL3ZpdGUtcGx1Z2luLXN2ZWx0ZSdcclxuaW1wb3J0IHsgcmVzb2x2ZSB9IGZyb20gJ25vZGU6cGF0aCdcclxuaW1wb3J0IGR0cyBmcm9tICd2aXRlLXBsdWdpbi1kdHMnXHJcbi8vIGltcG9ydCB7IGFuYWx5emVyIH0gZnJvbSAndml0ZS1idW5kbGUtYW5hbHl6ZXInO1xyXG5cclxuLy8gaHR0cHM6Ly92aXRlanMuZGV2L2NvbmZpZy9cclxuZXhwb3J0IGRlZmF1bHQgZGVmaW5lQ29uZmlnKHtcclxuICBzZXJ2ZXI6IHtcclxuICAgIGhvc3Q6IHRydWUsXHJcbiAgICBwb3J0OiA1MTc2LFxyXG4gICAgb3BlbjogJy4vZXhhbXBsZS9pbmRleC5odG1sJ1xyXG4gIH0sXHJcbiAgYnVpbGQ6IHtcclxuICAgIGFzc2V0c0lubGluZUxpbWl0OiAwLFxyXG4gICAgbWluaWZ5OiAndGVyc2VyJyxcclxuICAgIGxpYjoge1xyXG4gICAgICBlbnRyeTogJy4vaW5kZXgudHMnLFxyXG4gICAgICBmb3JtYXRzOiBbJ2VzJywgJ2lpZmUnXSxcclxuICAgICAgbmFtZTogJ0tQbGF5ZXInLFxyXG4gICAgICBmaWxlTmFtZTogKGZvcm1hdCkgPT4ge1xyXG4gICAgICAgIGlmIChmb3JtYXQgPT09ICdlcycpIHtcclxuICAgICAgICAgIHJldHVybiAna3BsYXllci5qcydcclxuICAgICAgICB9XHJcbiAgICAgICAgcmV0dXJuICdrcGxheWVyLm1pbi5qcydcclxuICAgICAgfVxyXG4gICAgfSxcclxuICAgIHJvbGx1cE9wdGlvbnM6IHtcclxuICAgICAgb3V0cHV0OiBbe1xyXG4gICAgICAgIGZvcm1hdDogJ2VzJyxcclxuICAgICAgICBkaXI6ICdkaXN0L2VzbScsXHJcbiAgICAgICAgYXNzZXRGaWxlTmFtZXM6IChhc3NldEluZm8pID0+IHtcclxuICAgICAgICAgIGlmIChhc3NldEluZm8ubmFtZSA9PT0gJ3N0eWxlLmNzcycpIHtcclxuICAgICAgICAgICAgcmV0dXJuICdrcGxheWVyLmNzcydcclxuICAgICAgICAgIH1cclxuICAgICAgICAgIHJldHVybiBhc3NldEluZm8ubmFtZSA/PyAnJ1xyXG4gICAgICAgIH0sXHJcbiAgICAgIH0sIHtcclxuICAgICAgICBmb3JtYXQ6ICdpaWZlJyxcclxuICAgICAgICBkaXI6ICdkaXN0JyxcclxuICAgICAgICBuYW1lOiAnS1BsYXllcicsXHJcbiAgICAgICAgYXNzZXRGaWxlTmFtZXM6IChhc3NldEluZm8pID0+IHtcclxuICAgICAgICAgIGlmIChhc3NldEluZm8ubmFtZSA9PT0gJ3N0eWxlLmNzcycpIHtcclxuICAgICAgICAgICAgcmV0dXJuICdrcGxheWVyLm1pbi5jc3MnXHJcbiAgICAgICAgICB9XHJcbiAgICAgICAgICByZXR1cm4gYXNzZXRJbmZvLm5hbWUgPz8gJydcclxuICAgICAgICB9LFxyXG4gICAgICB9LF0sXHJcbiAgICB9LFxyXG4gICAgdGVyc2VyT3B0aW9uczoge1xyXG4gICAgICBmb3JtYXQ6IHtcclxuICAgICAgICBjb21tZW50czogZmFsc2VcclxuICAgICAgfVxyXG4gICAgfVxyXG4gIH0sXHJcbiAgLy8gb3B0aW1pemVEZXBzOiB7XHJcbiAgLy8gICBpbmNsdWRlOiBbJ2ZvbnRzb3VyY2UtKiddLFxyXG4gIC8vIH0sXHJcbiAgcnVsZXM6IFtcclxuICAgIHtcclxuICAgICAgdGVzdDogL1xcLih3b2ZmfHdvZmYyfGVvdHx0dGZ8b3RmKSQvLFxyXG4gICAgICB1c2U6ICd1cmwtbG9hZGVyJyxcclxuICAgIH0sXHJcbiAgXSxcclxuICByZXNvbHZlOiB7XHJcbiAgICBhbGlhczoge1xyXG4gICAgICAnQHBsYXllcic6IHJlc29sdmUoX19kaXJuYW1lLCAnc3JjJyksXHJcbiAgICAgICdAcGFja2FnZXMnOiByZXNvbHZlKF9fZGlybmFtZSwgJy4uJylcclxuICAgIH0sXHJcbiAgICBleHRlbnNpb25zOiBbJy5tanMnLCAnLmpzJywgJy5tdHMnLCAnLnRzJywgJy5qc3gnLCAnLnRzeCcsICcuanNvbicsICcuc2NzcyddXHJcbiAgfSxcclxuICBwbHVnaW5zOiBbXHJcbiAgICBzdmVsdGUoKSxcclxuICAgIGR0cyh7XHJcbiAgICAgIHJvbGx1cFR5cGVzOiB0cnVlLFxyXG4gICAgfSksXHJcbiAgICAvLyBhbmFseXplcigpLFxyXG4gIF1cclxufSlcclxuIl0sCiAgIm1hcHBpbmdzIjogIjtBQUErWixTQUFTLG9CQUFvQjtBQUM1YixTQUFTLGNBQWM7QUFDdkIsU0FBUyxlQUFlO0FBQ3hCLE9BQU8sU0FBUztBQUhoQixJQUFNLG1DQUFtQztBQU96QyxJQUFPLHNCQUFRLGFBQWE7QUFBQSxFQUMxQixRQUFRO0FBQUEsSUFDTixNQUFNO0FBQUEsSUFDTixNQUFNO0FBQUEsSUFDTixNQUFNO0FBQUEsRUFDUjtBQUFBLEVBQ0EsT0FBTztBQUFBLElBQ0wsbUJBQW1CO0FBQUEsSUFDbkIsUUFBUTtBQUFBLElBQ1IsS0FBSztBQUFBLE1BQ0gsT0FBTztBQUFBLE1BQ1AsU0FBUyxDQUFDLE1BQU0sTUFBTTtBQUFBLE1BQ3RCLE1BQU07QUFBQSxNQUNOLFVBQVUsQ0FBQyxXQUFXO0FBQ3BCLFlBQUksV0FBVyxNQUFNO0FBQ25CLGlCQUFPO0FBQUEsUUFDVDtBQUNBLGVBQU87QUFBQSxNQUNUO0FBQUEsSUFDRjtBQUFBLElBQ0EsZUFBZTtBQUFBLE1BQ2IsUUFBUSxDQUFDO0FBQUEsUUFDUCxRQUFRO0FBQUEsUUFDUixLQUFLO0FBQUEsUUFDTCxnQkFBZ0IsQ0FBQyxjQUFjO0FBQzdCLGNBQUksVUFBVSxTQUFTLGFBQWE7QUFDbEMsbUJBQU87QUFBQSxVQUNUO0FBQ0EsaUJBQU8sVUFBVSxRQUFRO0FBQUEsUUFDM0I7QUFBQSxNQUNGLEdBQUc7QUFBQSxRQUNELFFBQVE7QUFBQSxRQUNSLEtBQUs7QUFBQSxRQUNMLE1BQU07QUFBQSxRQUNOLGdCQUFnQixDQUFDLGNBQWM7QUFDN0IsY0FBSSxVQUFVLFNBQVMsYUFBYTtBQUNsQyxtQkFBTztBQUFBLFVBQ1Q7QUFDQSxpQkFBTyxVQUFVLFFBQVE7QUFBQSxRQUMzQjtBQUFBLE1BQ0YsQ0FBRTtBQUFBLElBQ0o7QUFBQSxJQUNBLGVBQWU7QUFBQSxNQUNiLFFBQVE7QUFBQSxRQUNOLFVBQVU7QUFBQSxNQUNaO0FBQUEsSUFDRjtBQUFBLEVBQ0Y7QUFBQTtBQUFBO0FBQUE7QUFBQSxFQUlBLE9BQU87QUFBQSxJQUNMO0FBQUEsTUFDRSxNQUFNO0FBQUEsTUFDTixLQUFLO0FBQUEsSUFDUDtBQUFBLEVBQ0Y7QUFBQSxFQUNBLFNBQVM7QUFBQSxJQUNQLE9BQU87QUFBQSxNQUNMLFdBQVcsUUFBUSxrQ0FBVyxLQUFLO0FBQUEsTUFDbkMsYUFBYSxRQUFRLGtDQUFXLElBQUk7QUFBQSxJQUN0QztBQUFBLElBQ0EsWUFBWSxDQUFDLFFBQVEsT0FBTyxRQUFRLE9BQU8sUUFBUSxRQUFRLFNBQVMsT0FBTztBQUFBLEVBQzdFO0FBQUEsRUFDQSxTQUFTO0FBQUEsSUFDUCxPQUFPO0FBQUEsSUFDUCxJQUFJO0FBQUEsTUFDRixhQUFhO0FBQUEsSUFDZixDQUFDO0FBQUE7QUFBQSxFQUVIO0FBQ0YsQ0FBQzsiLAogICJuYW1lcyI6IFtdCn0K
