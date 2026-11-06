// vite.config.ts
import { defineConfig } from "file:///C:/Users/long/Desktop/easy-fan/kingsway-player/node_modules/.pnpm/vite@5.1.4_@types+node@20.11.24_sass@1.71.1_terser@5.28.1/node_modules/vite/dist/node/index.js";
import { svelte } from "file:///C:/Users/long/Desktop/easy-fan/kingsway-player/node_modules/.pnpm/@sveltejs+vite-plugin-svelt_9e852af75485d37d55edf612b6b9d350/node_modules/@sveltejs/vite-plugin-svelte/src/index.js";
import { resolve, normalize } from "path";
import cssInjectedByJsPlugin from "file:///C:/Users/long/Desktop/easy-fan/kingsway-player/node_modules/.pnpm/vite-plugin-css-injected-by_0da0e3f5fb95006e704e237bc972931f/node_modules/vite-plugin-css-injected-by-js/dist/esm/index.js";
import { fileURLToPath, URL } from "node:url";
import { existsSync, statSync } from "fs";
import sveltePreprocess from "file:///C:/Users/long/Desktop/easy-fan/kingsway-player/node_modules/.pnpm/svelte-preprocess@5.1.3_pos_53631022078c6076e9b758737ef8a7a0/node_modules/svelte-preprocess/dist/index.js";
var __vite_injected_original_dirname = "C:\\Users\\long\\Desktop\\easy-fan\\kingsway-player\\packages\\video-list-extend";
var __vite_injected_original_import_meta_url = "file:///C:/Users/long/Desktop/easy-fan/kingsway-player/packages/video-list-extend/vite.config.ts";
function createAliasPlugin(isDev) {
  const vodSrcPath = resolve(__vite_injected_original_dirname, "../vod/src");
  const videoListExtendSrcPath = fileURLToPath(new URL("./src", __vite_injected_original_import_meta_url));
  const normalizePathForCompare = (path) => path.replace(/\\/g, "/");
  const resolveWithIndex = (basePath, importPath) => {
    const fullPath = resolve(basePath, importPath);
    try {
      const stat = statSync(fullPath);
      if (stat.isDirectory()) {
        const indexPath = resolve(fullPath, "index.ts");
        if (existsSync(indexPath)) {
          return normalize(indexPath);
        }
        const indexJsPath = resolve(fullPath, "index.js");
        if (existsSync(indexJsPath)) {
          return normalize(indexJsPath);
        }
      } else if (stat.isFile()) {
        return normalize(fullPath);
      }
    } catch (e) {
      const tsPath = fullPath + ".ts";
      if (existsSync(tsPath)) {
        return normalize(tsPath);
      }
    }
    return normalize(fullPath);
  };
  return {
    name: "dynamic-alias",
    resolveId(id, importer) {
      if (id.startsWith("@/")) {
        const path = id.slice(2);
        if (importer) {
          const importerNormalized = normalizePathForCompare(importer);
          if (importerNormalized.includes("packages/vod") || importerNormalized.includes("vod/src")) {
            return resolveWithIndex(vodSrcPath, path);
          }
        }
        return resolveWithIndex(videoListExtendSrcPath, path);
      }
      return null;
    }
  };
}
var vite_config_default = defineConfig(({ command, mode }) => {
  const isDev = command === "serve";
  return {
    server: {
      host: true,
      port: 28003,
      open: true,
      proxy: {
        "^/vod": {
          target: "http://test-api.kingswayvideo.com",
          changeOrigin: true,
          autoRewrite: true,
          headers: {
            Referer: "https://dev-qa-kingsway.igeeker.org/videos/"
          }
        },
        "^/video-list-extended": {
          target: "https://test-api.kingswayvideo.com",
          changeOrigin: true,
          autoRewrite: true
        },
        "https://video-hls.kingswayvideo.com": {
          target: "https://video-hls.kingswayvideo.com",
          changeOrigin: true,
          autoRewrite: true
        }
      }
    },
    // 只在构建时使用 lib 模式
    ...isDev ? {} : {
      build: {
        minify: "terser",
        lib: {
          entry: "./index.ts",
          formats: ["es", "iife"],
          name: "VideoListExtend",
          fileName: (format) => {
            if (format === "es") {
              return "video-list-extend.js";
            }
            return "video-list-extend.min.js";
          }
        },
        rollupOptions: {
          output: [{
            format: "es",
            dir: "dist/esm"
          }, {
            format: "iife",
            dir: "dist",
            name: "VideoListExtend"
          }]
        }
      }
    },
    resolve: {
      alias: {
        "@player": resolve(__vite_injected_original_dirname, "../player/src"),
        "@vod": resolve(__vite_injected_original_dirname, "../vod/src"),
        "@packages": resolve(__vite_injected_original_dirname, ".."),
        // 开发模式下直接引用源码
        // 注意：更具体的路径（@kingsway/player/css）必须在更通用的路径（@kingsway/player）之前
        ...isDev ? {
          "@kingsway/vod-player": resolve(__vite_injected_original_dirname, "../vod/index.ts"),
          "@kingsway/player/css": resolve(__vite_injected_original_dirname, "../player/src/css/common.scss"),
          "@kingsway/player": resolve(__vite_injected_original_dirname, "../player/index.ts")
        } : {}
      },
      extensions: [".mjs", ".js", ".mts", ".ts", ".jsx", ".tsx", ".json", ".scss"]
    },
    css: {
      preprocessorOptions: {
        scss: {
          additionalData: (content, filename) => {
            if (filename && (filename.includes("packages/vod") || filename.includes("vod/src"))) {
              const vodMixins = resolve(__vite_injected_original_dirname, "../vod/src/common/styles/mixins.scss").replace(/\\/g, "/");
              return '@import "' + vodMixins + '";\n';
            }
            if (!filename || !filename.endsWith(".svelte")) {
              const videoListExtendMixins = resolve(__vite_injected_original_dirname, "./src/common/styles/mixins.scss").replace(/\\/g, "/");
              return '@import "' + videoListExtendMixins + '";\n';
            }
            return "";
          }
        }
      }
    },
    plugins: [
      // 自定义别名插件（必须在最前面）
      createAliasPlugin(isDev),
      svelte({
        preprocess: [
          // 首先处理来自 vod 的文件，注入 vod 的 mixins
          {
            style: ({ content, filename }) => {
              if (filename && (filename.includes("packages/vod") || filename.includes("vod/src"))) {
                const vodMixins = resolve(__vite_injected_original_dirname, "../vod/src/common/styles/mixins.scss").replace(/\\/g, "/");
                return {
                  code: `@import "${vodMixins}";
${content}`
                };
              }
              return null;
            }
          },
          // 然后使用 svelte-preprocess 处理 video-list-extend 自己的文件（使用字符串形式，与 vod 一致）
          sveltePreprocess({
            scss: {
              prependData: `@import "${resolve(__vite_injected_original_dirname, "./src/common/styles/mixins.scss").replace(/\\/g, "/")}";`
            }
          })
        ],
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
      // 只在构建时注入 CSS
      ...isDev ? [] : [cssInjectedByJsPlugin()]
    ]
  };
});
export {
  vite_config_default as default
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsidml0ZS5jb25maWcudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbImNvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9kaXJuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxsb25nXFxcXERlc2t0b3BcXFxcZWFzeS1mYW5cXFxca2luZ3N3YXktcGxheWVyXFxcXHBhY2thZ2VzXFxcXHZpZGVvLWxpc3QtZXh0ZW5kXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ZpbGVuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxsb25nXFxcXERlc2t0b3BcXFxcZWFzeS1mYW5cXFxca2luZ3N3YXktcGxheWVyXFxcXHBhY2thZ2VzXFxcXHZpZGVvLWxpc3QtZXh0ZW5kXFxcXHZpdGUuY29uZmlnLnRzXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ltcG9ydF9tZXRhX3VybCA9IFwiZmlsZTovLy9DOi9Vc2Vycy9sb25nL0Rlc2t0b3AvZWFzeS1mYW4va2luZ3N3YXktcGxheWVyL3BhY2thZ2VzL3ZpZGVvLWxpc3QtZXh0ZW5kL3ZpdGUuY29uZmlnLnRzXCI7aW1wb3J0IHsgZGVmaW5lQ29uZmlnIH0gZnJvbSAndml0ZSdcbmltcG9ydCB7IHN2ZWx0ZSB9IGZyb20gJ0BzdmVsdGVqcy92aXRlLXBsdWdpbi1zdmVsdGUnXG5pbXBvcnQgeyByZXNvbHZlLCBub3JtYWxpemUgfSBmcm9tICdwYXRoJztcbmltcG9ydCBjc3NJbmplY3RlZEJ5SnNQbHVnaW4gZnJvbSAndml0ZS1wbHVnaW4tY3NzLWluamVjdGVkLWJ5LWpzJ1xuaW1wb3J0IHsgZmlsZVVSTFRvUGF0aCwgVVJMIH0gZnJvbSAnbm9kZTp1cmwnO1xuaW1wb3J0IHR5cGUgeyBQbHVnaW4gfSBmcm9tICd2aXRlJztcbmltcG9ydCB7IGV4aXN0c1N5bmMsIHN0YXRTeW5jIH0gZnJvbSAnZnMnO1xuaW1wb3J0IHN2ZWx0ZVByZXByb2Nlc3MgZnJvbSAnc3ZlbHRlLXByZXByb2Nlc3MnO1xuXG4vLyBcdTgxRUFcdTVCOUFcdTRFNDlcdTYzRDJcdTRFRjZcdUZGMUFcdTY4MzlcdTYzNkVcdTY1ODdcdTRFRjZcdTY3NjVcdTZFOTBcdTUyQThcdTYwMDFcdTg5RTNcdTY3OTAgQC8gXHU1MjJCXHU1NDBEXHU1NDhDIEBraW5nc3dheS9wbGF5ZXIvY3NzXG5mdW5jdGlvbiBjcmVhdGVBbGlhc1BsdWdpbihpc0RldjogYm9vbGVhbik6IFBsdWdpbiB7XG4gIGNvbnN0IHZvZFNyY1BhdGggPSByZXNvbHZlKF9fZGlybmFtZSwgJy4uL3ZvZC9zcmMnKTtcbiAgY29uc3QgdmlkZW9MaXN0RXh0ZW5kU3JjUGF0aCA9IGZpbGVVUkxUb1BhdGgobmV3IFVSTCgnLi9zcmMnLCBpbXBvcnQubWV0YS51cmwpKTtcbiAgXG4gIC8vIFx1ODlDNFx1ODMwM1x1NTMxNlx1OERFRlx1NUY4NFx1NzUyOFx1NEU4RVx1NkJENFx1OEY4M1xuICBjb25zdCBub3JtYWxpemVQYXRoRm9yQ29tcGFyZSA9IChwYXRoOiBzdHJpbmcpID0+IHBhdGgucmVwbGFjZSgvXFxcXC9nLCAnLycpO1xuICBcbiAgLy8gXHU2OEMwXHU2N0U1XHU4REVGXHU1Rjg0XHU2NjJGXHU1NDI2XHU1QjU4XHU1NzI4XHVGRjBDXHU1OTgyXHU2NzlDXHU0RTBEXHU1QjU4XHU1NzI4XHU1MjE5XHU1QzFEXHU4QkQ1XHU2REZCXHU1MkEwIGluZGV4LnRzXG4gIGNvbnN0IHJlc29sdmVXaXRoSW5kZXggPSAoYmFzZVBhdGg6IHN0cmluZywgaW1wb3J0UGF0aDogc3RyaW5nKSA9PiB7XG4gICAgY29uc3QgZnVsbFBhdGggPSByZXNvbHZlKGJhc2VQYXRoLCBpbXBvcnRQYXRoKTtcbiAgICBcbiAgICB0cnkge1xuICAgICAgY29uc3Qgc3RhdCA9IHN0YXRTeW5jKGZ1bGxQYXRoKTtcbiAgICAgIGlmIChzdGF0LmlzRGlyZWN0b3J5KCkpIHtcbiAgICAgICAgLy8gXHU1OTgyXHU2NzlDXHU2NjJGXHU3NkVFXHU1RjU1XHVGRjBDXHU1QzFEXHU4QkQ1IGluZGV4LnRzXG4gICAgICAgIGNvbnN0IGluZGV4UGF0aCA9IHJlc29sdmUoZnVsbFBhdGgsICdpbmRleC50cycpO1xuICAgICAgICBpZiAoZXhpc3RzU3luYyhpbmRleFBhdGgpKSB7XG4gICAgICAgICAgcmV0dXJuIG5vcm1hbGl6ZShpbmRleFBhdGgpO1xuICAgICAgICB9XG4gICAgICAgIC8vIFx1NTk4Mlx1Njc5Q1x1NkNBMVx1NjcwOSBpbmRleC50c1x1RkYwQ1x1NUMxRFx1OEJENSBpbmRleC5qc1xuICAgICAgICBjb25zdCBpbmRleEpzUGF0aCA9IHJlc29sdmUoZnVsbFBhdGgsICdpbmRleC5qcycpO1xuICAgICAgICBpZiAoZXhpc3RzU3luYyhpbmRleEpzUGF0aCkpIHtcbiAgICAgICAgICByZXR1cm4gbm9ybWFsaXplKGluZGV4SnNQYXRoKTtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIGlmIChzdGF0LmlzRmlsZSgpKSB7XG4gICAgICAgIHJldHVybiBub3JtYWxpemUoZnVsbFBhdGgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIC8vIFx1NTk4Mlx1Njc5Q1x1OERFRlx1NUY4NFx1NEUwRFx1NUI1OFx1NTcyOFx1RkYwQ1x1NUMxRFx1OEJENVx1NkRGQlx1NTJBMCAudHMgXHU2MjY5XHU1QzU1XHU1NDBEXG4gICAgICBjb25zdCB0c1BhdGggPSBmdWxsUGF0aCArICcudHMnO1xuICAgICAgaWYgKGV4aXN0c1N5bmModHNQYXRoKSkge1xuICAgICAgICByZXR1cm4gbm9ybWFsaXplKHRzUGF0aCk7XG4gICAgICB9XG4gICAgfVxuICAgIFxuICAgIHJldHVybiBub3JtYWxpemUoZnVsbFBhdGgpO1xuICB9O1xuICBcbiAgcmV0dXJuIHtcbiAgICBuYW1lOiAnZHluYW1pYy1hbGlhcycsXG4gICAgcmVzb2x2ZUlkKGlkLCBpbXBvcnRlcikge1xuICAgICAgLy8gXHU1OTA0XHU3NDA2IEAvIFx1NTIyQlx1NTQwRFxuICAgICAgaWYgKGlkLnN0YXJ0c1dpdGgoJ0AvJykpIHtcbiAgICAgICAgY29uc3QgcGF0aCA9IGlkLnNsaWNlKDIpO1xuICAgICAgICAvLyBcdTU5ODJcdTY3OUNcdTVCRkNcdTUxNjVcdTY3NjVcdTgxRUEgdm9kIFx1NTMwNVx1RkYwQ1x1NEY3Rlx1NzUyOCB2b2QgXHU3Njg0IHNyY1xuICAgICAgICBpZiAoaW1wb3J0ZXIpIHtcbiAgICAgICAgICBjb25zdCBpbXBvcnRlck5vcm1hbGl6ZWQgPSBub3JtYWxpemVQYXRoRm9yQ29tcGFyZShpbXBvcnRlcik7XG4gICAgICAgICAgaWYgKGltcG9ydGVyTm9ybWFsaXplZC5pbmNsdWRlcygncGFja2FnZXMvdm9kJykgfHwgaW1wb3J0ZXJOb3JtYWxpemVkLmluY2x1ZGVzKCd2b2Qvc3JjJykpIHtcbiAgICAgICAgICAgIHJldHVybiByZXNvbHZlV2l0aEluZGV4KHZvZFNyY1BhdGgsIHBhdGgpO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgICAvLyBcdTU0MjZcdTUyMTlcdTRGN0ZcdTc1MjggdmlkZW8tbGlzdC1leHRlbmQgXHU3Njg0IHNyY1xuICAgICAgICByZXR1cm4gcmVzb2x2ZVdpdGhJbmRleCh2aWRlb0xpc3RFeHRlbmRTcmNQYXRoLCBwYXRoKTtcbiAgICAgIH1cbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfTtcbn1cblxuLy8gaHR0cHM6Ly92aXRlanMuZGV2L2NvbmZpZy9cbmV4cG9ydCBkZWZhdWx0IGRlZmluZUNvbmZpZygoeyBjb21tYW5kLCBtb2RlIH0pID0+IHtcbiAgY29uc3QgaXNEZXYgPSBjb21tYW5kID09PSAnc2VydmUnO1xuICBcbiAgcmV0dXJuIHtcbiAgc2VydmVyOiB7XG4gICAgaG9zdDogdHJ1ZSxcbiAgICBwb3J0OiAyODAwMyxcbiAgICAgIG9wZW46IHRydWUsXG4gICAgcHJveHk6IHtcbiAgICAgICdeL3ZvZCc6IHtcbiAgICAgICAgdGFyZ2V0OiAnaHR0cDovL3Rlc3QtYXBpLmtpbmdzd2F5dmlkZW8uY29tJyxcbiAgICAgICAgY2hhbmdlT3JpZ2luOiB0cnVlLFxuICAgICAgICBhdXRvUmV3cml0ZTogdHJ1ZSxcbiAgICAgICAgaGVhZGVyczoge1xuICAgICAgICAgIFJlZmVyZXI6ICdodHRwczovL2Rldi1xYS1raW5nc3dheS5pZ2Vla2VyLm9yZy92aWRlb3MvJ1xuICAgICAgICB9LFxuICAgICAgfSxcbiAgICAgICAgJ14vdmlkZW8tbGlzdC1leHRlbmRlZCc6IHtcbiAgICAgICAgICB0YXJnZXQ6ICdodHRwczovL3Rlc3QtYXBpLmtpbmdzd2F5dmlkZW8uY29tJyxcbiAgICAgICAgICBjaGFuZ2VPcmlnaW46IHRydWUsXG4gICAgICAgICAgYXV0b1Jld3JpdGU6IHRydWUsXG4gICAgICAgIH0sXG4gICAgICAnaHR0cHM6Ly92aWRlby1obHMua2luZ3N3YXl2aWRlby5jb20nOiB7XG4gICAgICAgIHRhcmdldDogJ2h0dHBzOi8vdmlkZW8taGxzLmtpbmdzd2F5dmlkZW8uY29tJyxcbiAgICAgICAgY2hhbmdlT3JpZ2luOiB0cnVlLFxuICAgICAgICBhdXRvUmV3cml0ZTogdHJ1ZSxcbiAgICAgIH0sXG4gICAgfVxuICB9LFxuICAgIC8vIFx1NTNFQVx1NTcyOFx1Njc4NFx1NUVGQVx1NjVGNlx1NEY3Rlx1NzUyOCBsaWIgXHU2QTIxXHU1RjBGXG4gICAgLi4uKGlzRGV2ID8ge30gOiB7XG4gIGJ1aWxkOiB7XG4gICAgbWluaWZ5OiAndGVyc2VyJyxcbiAgICBsaWI6IHtcbiAgICAgIGVudHJ5OiAnLi9pbmRleC50cycsXG4gICAgICBmb3JtYXRzOiBbJ2VzJywgJ2lpZmUnXSxcbiAgICAgIG5hbWU6ICdWaWRlb0xpc3RFeHRlbmQnLFxuICAgICAgZmlsZU5hbWU6IChmb3JtYXQpID0+IHtcbiAgICAgICAgaWYgKGZvcm1hdCA9PT0gJ2VzJykge1xuICAgICAgICAgIHJldHVybiAndmlkZW8tbGlzdC1leHRlbmQuanMnXG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuICd2aWRlby1saXN0LWV4dGVuZC5taW4uanMnXG4gICAgICB9XG4gICAgfSxcbiAgICByb2xsdXBPcHRpb25zOiB7XG4gICAgICBvdXRwdXQ6IFt7XG4gICAgICAgIGZvcm1hdDogJ2VzJyxcbiAgICAgICAgZGlyOiAnZGlzdC9lc20nLFxuICAgICAgfSwge1xuICAgICAgICBmb3JtYXQ6ICdpaWZlJyxcbiAgICAgICAgZGlyOiAnZGlzdCcsXG4gICAgICAgIG5hbWU6ICdWaWRlb0xpc3RFeHRlbmQnLFxuICAgICAgfV0sXG4gICAgfVxuICB9LFxuICAgIH0pLFxuICByZXNvbHZlOiB7XG4gICAgYWxpYXM6IHtcbiAgICAgICdAcGxheWVyJzogcmVzb2x2ZShfX2Rpcm5hbWUsICcuLi9wbGF5ZXIvc3JjJyksXG4gICAgICAnQHZvZCc6IHJlc29sdmUoX19kaXJuYW1lLCAnLi4vdm9kL3NyYycpLFxuICAgICAgICAnQHBhY2thZ2VzJzogcmVzb2x2ZShfX2Rpcm5hbWUsICcuLicpLFxuICAgICAgICAvLyBcdTVGMDBcdTUzRDFcdTZBMjFcdTVGMEZcdTRFMEJcdTc2RjRcdTYzQTVcdTVGMTVcdTc1MjhcdTZFOTBcdTc4MDFcbiAgICAgICAgLy8gXHU2Q0U4XHU2MTBGXHVGRjFBXHU2NkY0XHU1MTc3XHU0RjUzXHU3Njg0XHU4REVGXHU1Rjg0XHVGRjA4QGtpbmdzd2F5L3BsYXllci9jc3NcdUZGMDlcdTVGQzVcdTk4N0JcdTU3MjhcdTY2RjRcdTkwMUFcdTc1MjhcdTc2ODRcdThERUZcdTVGODRcdUZGMDhAa2luZ3N3YXkvcGxheWVyXHVGRjA5XHU0RTRCXHU1MjREXG4gICAgICAgIC4uLihpc0RldiA/IHtcbiAgICAgICAgICAnQGtpbmdzd2F5L3ZvZC1wbGF5ZXInOiByZXNvbHZlKF9fZGlybmFtZSwgJy4uL3ZvZC9pbmRleC50cycpLFxuICAgICAgICAgICdAa2luZ3N3YXkvcGxheWVyL2Nzcyc6IHJlc29sdmUoX19kaXJuYW1lLCAnLi4vcGxheWVyL3NyYy9jc3MvY29tbW9uLnNjc3MnKSxcbiAgICAgICAgICAnQGtpbmdzd2F5L3BsYXllcic6IHJlc29sdmUoX19kaXJuYW1lLCAnLi4vcGxheWVyL2luZGV4LnRzJyksXG4gICAgICAgIH0gOiB7fSlcbiAgICB9LFxuICAgIGV4dGVuc2lvbnM6IFsnLm1qcycsICcuanMnLCAnLm10cycsICcudHMnLCAnLmpzeCcsICcudHN4JywgJy5qc29uJywgJy5zY3NzJ11cbiAgfSxcbiAgY3NzOiB7XG4gICAgcHJlcHJvY2Vzc29yT3B0aW9uczoge1xuICAgICAgc2Nzczoge1xuICAgICAgICAgIGFkZGl0aW9uYWxEYXRhOiAoY29udGVudCwgZmlsZW5hbWUpID0+IHtcbiAgICAgICAgICAgIC8vIFx1NTk4Mlx1Njc5Q1x1NjU4N1x1NEVGNlx1Njc2NVx1ODFFQSB2b2QgXHU1MzA1XHVGRjBDXHU0RjdGXHU3NTI4IHZvZCBcdTc2ODQgbWl4aW5zXG4gICAgICAgICAgICBpZiAoZmlsZW5hbWUgJiYgKGZpbGVuYW1lLmluY2x1ZGVzKCdwYWNrYWdlcy92b2QnKSB8fCBmaWxlbmFtZS5pbmNsdWRlcygndm9kL3NyYycpKSkge1xuICAgICAgICAgICAgICBjb25zdCB2b2RNaXhpbnMgPSByZXNvbHZlKF9fZGlybmFtZSwgJy4uL3ZvZC9zcmMvY29tbW9uL3N0eWxlcy9taXhpbnMuc2NzcycpLnJlcGxhY2UoL1xcXFwvZywgJy8nKTtcbiAgICAgICAgICAgICAgcmV0dXJuICdAaW1wb3J0IFwiJyArIHZvZE1peGlucyArICdcIjtcXG4nO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgLy8gXHU1NDI2XHU1MjE5XHU0RjdGXHU3NTI4IHZpZGVvLWxpc3QtZXh0ZW5kIFx1NzY4NCBtaXhpbnNcdUZGMDhcdTRGNDZcdTUzRUFcdTU3MjhcdTk3NUUgU3ZlbHRlIFx1NjU4N1x1NEVGNlx1NEUyRFx1RkYwQ1N2ZWx0ZSBcdTY1ODdcdTRFRjZcdTc1MzEgc3ZlbHRlLmNvbmZpZy5qcyBcdTU5MDRcdTc0MDZcdUZGMDlcbiAgICAgICAgICAgIGlmICghZmlsZW5hbWUgfHwgIWZpbGVuYW1lLmVuZHNXaXRoKCcuc3ZlbHRlJykpIHtcbiAgICAgICAgICAgICAgY29uc3QgdmlkZW9MaXN0RXh0ZW5kTWl4aW5zID0gcmVzb2x2ZShfX2Rpcm5hbWUsICcuL3NyYy9jb21tb24vc3R5bGVzL21peGlucy5zY3NzJykucmVwbGFjZSgvXFxcXC9nLCAnLycpO1xuICAgICAgICAgICAgICByZXR1cm4gJ0BpbXBvcnQgXCInICsgdmlkZW9MaXN0RXh0ZW5kTWl4aW5zICsgJ1wiO1xcbic7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXR1cm4gJyc7XG4gICAgICAgICAgfVxuICAgICAgfSxcbiAgICB9LFxuICB9LFxuICBwbHVnaW5zOiBbXG4gICAgICAvLyBcdTgxRUFcdTVCOUFcdTRFNDlcdTUyMkJcdTU0MERcdTYzRDJcdTRFRjZcdUZGMDhcdTVGQzVcdTk4N0JcdTU3MjhcdTY3MDBcdTUyNERcdTk3NjJcdUZGMDlcbiAgICAgIGNyZWF0ZUFsaWFzUGx1Z2luKGlzRGV2KSxcbiAgICBzdmVsdGUoe1xuICAgICAgICBwcmVwcm9jZXNzOiBbXG4gICAgICAgICAgLy8gXHU5OTk2XHU1MTQ4XHU1OTA0XHU3NDA2XHU2NzY1XHU4MUVBIHZvZCBcdTc2ODRcdTY1ODdcdTRFRjZcdUZGMENcdTZDRThcdTUxNjUgdm9kIFx1NzY4NCBtaXhpbnNcbiAgICAgICAgICB7XG4gICAgICAgICAgICBzdHlsZTogKHsgY29udGVudCwgZmlsZW5hbWUgfSkgPT4ge1xuICAgICAgICAgICAgICBpZiAoZmlsZW5hbWUgJiYgKGZpbGVuYW1lLmluY2x1ZGVzKCdwYWNrYWdlcy92b2QnKSB8fCBmaWxlbmFtZS5pbmNsdWRlcygndm9kL3NyYycpKSkge1xuICAgICAgICAgICAgICAgIGNvbnN0IHZvZE1peGlucyA9IHJlc29sdmUoX19kaXJuYW1lLCAnLi4vdm9kL3NyYy9jb21tb24vc3R5bGVzL21peGlucy5zY3NzJykucmVwbGFjZSgvXFxcXC9nLCAnLycpO1xuICAgICAgICAgICAgICAgIHJldHVybiB7XG4gICAgICAgICAgICAgICAgICBjb2RlOiBgQGltcG9ydCBcIiR7dm9kTWl4aW5zfVwiO1xcbiR7Y29udGVudH1gXG4gICAgICAgICAgICAgICAgfTtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICByZXR1cm4gbnVsbDsgLy8gXHU4RkQ0XHU1NkRFIG51bGwgXHU4ODY4XHU3OTNBXHU0RTBEXHU1OTA0XHU3NDA2XHVGRjBDXHU3RUU3XHU3RUVEXHU0RTBCXHU0RTAwXHU0RTJBXHU5ODg0XHU1OTA0XHU3NDA2XHU1NjY4XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSxcbiAgICAgICAgICAvLyBcdTcxMzZcdTU0MEVcdTRGN0ZcdTc1Mjggc3ZlbHRlLXByZXByb2Nlc3MgXHU1OTA0XHU3NDA2IHZpZGVvLWxpc3QtZXh0ZW5kIFx1ODFFQVx1NURGMVx1NzY4NFx1NjU4N1x1NEVGNlx1RkYwOFx1NEY3Rlx1NzUyOFx1NUI1N1x1N0IyNlx1NEUzMlx1NUY2Mlx1NUYwRlx1RkYwQ1x1NEUwRSB2b2QgXHU0RTAwXHU4MUY0XHVGRjA5XG4gICAgICAgICAgc3ZlbHRlUHJlcHJvY2Vzcyh7XG4gICAgICAgICAgICBzY3NzOiB7XG4gICAgICAgICAgICAgIHByZXBlbmREYXRhOiBgQGltcG9ydCBcIiR7cmVzb2x2ZShfX2Rpcm5hbWUsICcuL3NyYy9jb21tb24vc3R5bGVzL21peGlucy5zY3NzJykucmVwbGFjZSgvXFxcXC9nLCAnLycpfVwiO2BcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgfSlcbiAgICAgICAgXSxcbiAgICAgIG9ud2Fybih3YXJuaW5nLCBoYW5kbGVyKSB7XG4gICAgICAgIGNvbnN0IGlnbm9yZUNvZGUgPSBbXG4gICAgICAgICAgJ2ExMXktY2xpY2stZXZlbnRzLWhhdmUta2V5LWV2ZW50cycsXG4gICAgICAgICAgJ2ExMXktbm8tc3RhdGljLWVsZW1lbnQtaW50ZXJhY3Rpb25zJyxcbiAgICAgICAgICAnYTExeS1tb3VzZS1ldmVudHMtaGF2ZS1rZXktZXZlbnRzJyxcbiAgICAgICAgXVxuICAgICAgICBpZiAoaWdub3JlQ29kZS5pbmNsdWRlcyh3YXJuaW5nLmNvZGUpKSByZXR1cm47XG5cbiAgICAgICAgLy8gbGV0IFJvbGx1cCBoYW5kbGUgYWxsIG90aGVyIHdhcm5pbmdzIG5vcm1hbGx5XG4gICAgICAgIGhhbmRsZXIgJiYgaGFuZGxlcih3YXJuaW5nKTtcbiAgICAgIH1cbiAgICB9KSxcbiAgICAgIC8vIFx1NTNFQVx1NTcyOFx1Njc4NFx1NUVGQVx1NjVGNlx1NkNFOFx1NTE2NSBDU1NcbiAgICAgIC4uLihpc0RldiA/IFtdIDogW2Nzc0luamVjdGVkQnlKc1BsdWdpbigpXSksXG4gIF1cbiAgfTtcbn0pIl0sCiAgIm1hcHBpbmdzIjogIjtBQUE2WixTQUFTLG9CQUFvQjtBQUMxYixTQUFTLGNBQWM7QUFDdkIsU0FBUyxTQUFTLGlCQUFpQjtBQUNuQyxPQUFPLDJCQUEyQjtBQUNsQyxTQUFTLGVBQWUsV0FBVztBQUVuQyxTQUFTLFlBQVksZ0JBQWdCO0FBQ3JDLE9BQU8sc0JBQXNCO0FBUDdCLElBQU0sbUNBQW1DO0FBQWdPLElBQU0sMkNBQTJDO0FBVTFULFNBQVMsa0JBQWtCLE9BQXdCO0FBQ2pELFFBQU0sYUFBYSxRQUFRLGtDQUFXLFlBQVk7QUFDbEQsUUFBTSx5QkFBeUIsY0FBYyxJQUFJLElBQUksU0FBUyx3Q0FBZSxDQUFDO0FBRzlFLFFBQU0sMEJBQTBCLENBQUMsU0FBaUIsS0FBSyxRQUFRLE9BQU8sR0FBRztBQUd6RSxRQUFNLG1CQUFtQixDQUFDLFVBQWtCLGVBQXVCO0FBQ2pFLFVBQU0sV0FBVyxRQUFRLFVBQVUsVUFBVTtBQUU3QyxRQUFJO0FBQ0YsWUFBTSxPQUFPLFNBQVMsUUFBUTtBQUM5QixVQUFJLEtBQUssWUFBWSxHQUFHO0FBRXRCLGNBQU0sWUFBWSxRQUFRLFVBQVUsVUFBVTtBQUM5QyxZQUFJLFdBQVcsU0FBUyxHQUFHO0FBQ3pCLGlCQUFPLFVBQVUsU0FBUztBQUFBLFFBQzVCO0FBRUEsY0FBTSxjQUFjLFFBQVEsVUFBVSxVQUFVO0FBQ2hELFlBQUksV0FBVyxXQUFXLEdBQUc7QUFDM0Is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
