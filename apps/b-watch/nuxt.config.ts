import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { formatDate } from "@polyv/utils/es/date";
import type { NitroOptions } from "nitropack/types";
import AutoImport from "unplugin-auto-import/vite";
import { ElementPlusResolver } from "unplugin-vue-components/resolvers";
import Components from "unplugin-vue-components/vite";
import { getAssetsOrigin } from "@polyv/publish/lib/oss";
import { resolveWatchCdnURL } from "./utils/resolveWatchCdnURL";

const aliOssServerStub = fileURLToPath(
  new URL("./stubs/ali-oss.server.ts", import.meta.url),
);
const cosJsSdkServerStub = fileURLToPath(
  new URL("./stubs/cos-js-sdk-v5.server.ts", import.meta.url),
);
const vueTypesShim = fileURLToPath(
  new URL("./node_modules/vue-types/dist/shim.mjs", import.meta.url),
);
const isEsmStub = fileURLToPath(new URL("./stubs/is-esm.ts", import.meta.url));
const agentBaseStub = fileURLToPath(
  new URL("./stubs/agent-base.stub.ts", import.meta.url),
);
const httpsProxyAgentStub = fileURLToPath(
  new URL("./stubs/https-proxy-agent.stub.ts", import.meta.url),
);
const debugStub = fileURLToPath(new URL("./stubs/debug.stub.ts", import.meta.url));

const isCloudflarePages = process.env.NITRO_PRESET === "cloudflare-pages";

const cloudflareServerAliases: Record<string, string> = isCloudflarePages
  ? {
      "vue-types": vueTypesShim,
      is: isEsmStub,
      "agent-base": agentBaseStub,
      "https-proxy-agent": httpsProxyAgentStub,
      debug: debugStub,
    }
  : {};

const buildTime = formatDate(Date.now(), "YYYY-MM-DD hh:mm:ss");

function getServiceApiDomain(): string {
  return process.env.NUXT_SERVICE_API_DOMAIN || "";
}

function getServiceApiReferer(): string {
  return process.env.NUXT_SERVICE_API_REFEER || "";
}

function getProxyHeaders() {
  const headers: Record<string, string> = {};
  const envReferer =
    process.env.NUXT_SERVICE_API_REFEER ||
    String(import.meta.env.NUXT_SERVICE_API_REFEER || "");

  if (envReferer) {
    headers.Referer = envReferer.startsWith("http")
      ? envReferer
      : `https://${envReferer}`;
  } else if (import.meta.dev) {
    headers.Referer = getServiceApiReferer();
  } else {
    headers.Referer = "https://$headers.host";
  }

  return headers;
}

const publicPath = resolveWatchCdnURL({
  buildEnv: process.env.NUXT_BUILD_ENV,
  envName: process.env.NUXT_ENV_NAME,
  deployMode: process.env.DEPLOY_MODE,
  assetsOrigin: process.env.NUXT_BUILD_ENV
    ? getAssetsOrigin(process.env.NUXT_BUILD_ENV)
    : undefined,
});

/** 同级有 catalog 源码时走 HMR；CI / 私有 npm 没有该目录则用 node_modules 里的 dist */
const catalogSrcDir = fileURLToPath(
  new URL("../kingsway-video-catalog/src", import.meta.url),
);
const hasLocalCatalogSrc = existsSync(catalogSrcDir);
const catalogSrcAliases: Record<string, string> = hasLocalCatalogSrc
  ? {
      "@kingsway/video-catalog/render/style.css": fileURLToPath(
        new URL(
          "../kingsway-video-catalog/src/render/styles.css",
          import.meta.url,
        ),
      ),
      "@kingsway/video-catalog/render/swipe": fileURLToPath(
        new URL("../kingsway-video-catalog/src/render/swipe.ts", import.meta.url),
      ),
      "@kingsway/video-catalog/render/page": fileURLToPath(
        new URL("../kingsway-video-catalog/src/render/page.ts", import.meta.url),
      ),
      "@kingsway/video-catalog/render/chrome": fileURLToPath(
        new URL(
          "../kingsway-video-catalog/src/render/chrome.ts",
          import.meta.url,
        ),
      ),
      "@kingsway/video-catalog/render": fileURLToPath(
        new URL(
          "../kingsway-video-catalog/src/render/index.ts",
          import.meta.url,
        ),
      ),
      "@kingsway/video-catalog": fileURLToPath(
        new URL("../kingsway-video-catalog/src/index.ts", import.meta.url),
      ),
    }
  : {};
const catalogFsAllow = hasLocalCatalogSrc
  ? [fileURLToPath(new URL("../kingsway-video-catalog", import.meta.url))]
  : [];
const hasInstalledCatalog = existsSync(
  fileURLToPath(
    new URL(
      "./node_modules/@kingsway/video-catalog/package.json",
      import.meta.url,
    ),
  ),
);
const catalogStub = fileURLToPath(
  new URL("./stubs/video-catalog.ts", import.meta.url),
);
const catalogStubCss = fileURLToPath(
  new URL("./stubs/video-catalog.css", import.meta.url),
);
/** 墨西哥本地没有私有包，也没有同级源码时，用空实现让观看页能打开。 */
const useCatalogStub = !hasLocalCatalogSrc && !hasInstalledCatalog;
const catalogStubAliases: Record<string, string> = useCatalogStub
  ? {
      "@kingsway/video-catalog/render/style.css": catalogStubCss,
      "@kingsway/video-catalog/render/swipe": catalogStub,
      "@kingsway/video-catalog/render/page": catalogStub,
      "@kingsway/video-catalog/render/chrome": catalogStub,
      "@kingsway/video-catalog/render": catalogStub,
      "@kingsway/video-catalog": catalogStub,
    }
  : {};
const catalogTsPath = useCatalogStub
  ? ["../stubs/video-catalog.ts"]
  : null;

console.info("process.env.NUXT_BUILD_ENV", process.env.NUXT_BUILD_ENV);
console.info("process.env.NUXT_ENV_NAME", process.env.NUXT_ENV_NAME);
console.info("publicPath", publicPath);

const proxyOptions: NitroOptions["devProxy"] = {
  // verify-password / video-no-cache 由 server/routes 处理
  "^/vod/(?!video/verify-password)(?!video-no-cache/)": {
    target: getServiceApiDomain(),
    changeOrigin: true,
    autoRewrite: true,
    headers: getProxyHeaders(),
  },
  "^/brand-channel": {
    target: getServiceApiDomain(),
    changeOrigin: true,
    autoRewrite: true,
    headers: getProxyHeaders(),
  },
  // 专栏观看端 API（从 cuplayer-watch 合并）
  "^/video-column": {
    target: getServiceApiDomain(),
    changeOrigin: true,
    autoRewrite: true,
    headers: getProxyHeaders(),
  },
  "^/auth/": {
    target: getServiceApiDomain(),
    changeOrigin: true,
    autoRewrite: true,
    headers: getProxyHeaders(),
  },
  "^/cos/": {
    target: getServiceApiDomain(),
    changeOrigin: true,
    autoRewrite: true,
    headers: getProxyHeaders(),
  },
  "^/video/share-page-footer": {
    target: getServiceApiDomain(),
    changeOrigin: true,
    autoRewrite: true,
    headers: getProxyHeaders(),
  },
  // 播放器跑马灯校验。本地 apiDomain 指到观看页，不代理时这条请求会落到 Nuxt 的 HTML。
  "^/video/marquee": {
    target: getServiceApiDomain(),
    changeOrigin: true,
    autoRewrite: true,
    headers: getProxyHeaders(),
  },
  "^/watch-resolver": {
    target: getServiceApiDomain(),
    changeOrigin: true,
    autoRewrite: true,
    headers: getProxyHeaders(),
  },
  "^/video-catalog": {
    target: import.meta.env.NUXT_SERVICE_API_DOMAIN,
    changeOrigin: true,
    autoRewrite: true,
    headers: getProxyHeaders(),
  },
};

export default defineNuxtConfig({
  app: {
    head: {
      htmlAttrs: {
        lang: "es-MX",
      },
      meta: [
        {
          name: "viewport",
          content: "width=device-width,initial-scale=1,viewport-fit=cover",
        },
      ],
      link: [
        {
          key: "site-favicon",
          rel: "icon",
          type: "image/svg+xml",
          href: "/qrvidea.svg#mark",
        },
        {
          rel: "dns-prefetch",
          href: "//static.kingswayvideo.com",
        },
        {
          rel: "preconnect",
          href: "https://static.kingswayvideo.com",
          crossorigin: "",
        },
      ],
      // script: [
      //   {
      //     src: "{{ playerScriptUrl }}",
      //     // src: 'https://test-m-assets.kingswayvideo.com/cuplayer-vod-player/cu-dev/vod-player.min.js',
      //     // @ts-ignore
      //     body: true,
      //   },
      // ],
    },
    // 同源资源沿用 app.baseURL，避免 /watch 下从根路径重复加载入口模块。
    cdnURL: publicPath === "/" ? "" : publicPath,
  },

  devtools: { enabled: false },

  devServer: {
    port: 10400,
    host: "0.0.0.0",
  },

  // 定义运行时配置
  runtimeConfig: {
    serviceApiDomain: process.env.NUXT_SERVICE_API_DOMAIN || "",
    serviceApiReferer: process.env.NUXT_SERVICE_API_REFEER || "",
    // 公共密钥（客户端可用）
    public: {
      /** 构建时间 */
      buildTime,
      playerScriptUrl: process.env.NUXT_PUBLIC_PLAYER_SCRIPT_URL,
      /** QRVidea 官网地址，用于独立观看页的品牌导航。 */
      officialSiteUrl: process.env.NUXT_PUBLIC_OFFICIAL_SITE_URL || "https://videa.qrveo.com",
      /** 专栏 API 根地址（客户端默认同源；可显式覆盖） */
      apiBaseUrl: process.env.NUXT_PUBLIC_API_BASE_URL || "",
      /** 图文/PDF 素材 CDN 域名 */
      materialCdnBase:
        process.env.NUXT_PUBLIC_MATERIAL_CDN_BASE ||
        (process.env.NUXT_ENV_NAME === "prod" || process.env.NUXT_ENV_NAME === "pre"
          ? "https://static.kingswayvideo.com"
          : process.env.NUXT_BUILD_ENV === "ksw-front-prod"
            ? "https://material.cuplayer.net"
            : "https://static.kingswayvideo.com"),
      /** 平台默认观看页根地址 */
      watchDomain:
        process.env.NUXT_PUBLIC_WATCH_DOMAIN ||
        (process.env.NUXT_ENV_NAME === "prod"
          ? "https://v.qrveo.com"
          : process.env.NUXT_ENV_NAME === "pre"
            ? "https://pre-v.qrveo.com"
            : process.env.NUXT_BUILD_ENV === "ksw-front-prod"
              ? "https://m.kingswayvideo.com"
              : "https://test-m.kingswayvideo.com"),
      /** 点播 share 反代默认 Host */
      playerWatchDomain:
        process.env.NUXT_PUBLIC_PLAYER_WATCH_DOMAIN ||
        (process.env.NUXT_BUILD_ENV === "ksw-front-prod"
          ? "go.plvideo.cn"
          : "develop-3-my.polyv.net"),
      /**
       * HLS 切片域名（私有化注入 NUXT_PUBLIC_VOD_HLS_DOMAIN）。
       * 未设置时前端回退云端 video-hls；设置后 m3u8 改写优先使用该值。
       */
      vodHlsDomain: process.env.NUXT_PUBLIC_VOD_HLS_DOMAIN || "",
    },
  },

  modules: ["@pinia/nuxt", "@nuxtjs/i18n"],

  css: [
    "~/assets/styles/main.scss",
    "~/assets/css/column-theme.css",
    // element-plus base.css（含 :root 设计变量）改为随用到的组件（toast / dialog）按需加载，
    // 避免在每个页面都作为渲染阻塞 CSS 进入首屏关键路径。
  ],

  typescript: {
    strict: true,
    // CF 试打包先跳过（项目内既有 useFetch 泛型 TS2558）；正式 Node 构建仍检查
    typeCheck: !isCloudflarePages,
    tsConfig: {
      compilerOptions: {
        paths: {
          // 本地 sibling 源码时跟 Vite alias 一致，避免 schema 改了 dist 未重建导致 vue-tsc 报错
          "@kingsway/video-catalog":
            catalogTsPath ||
            (hasLocalCatalogSrc
              ? ["../../kingsway-video-catalog/src/index.ts"]
              : ["../node_modules/@kingsway/video-catalog/dist/index.d.ts"]),
          "@kingsway/video-catalog/render/swipe":
            catalogTsPath ||
            (hasLocalCatalogSrc
              ? ["../../kingsway-video-catalog/src/render/swipe.ts"]
              : [
                  "../node_modules/@kingsway/video-catalog/dist/render/index.d.ts",
                ]),
          "@kingsway/video-catalog/render/page":
            catalogTsPath ||
            (hasLocalCatalogSrc
              ? ["../../kingsway-video-catalog/src/render/page.ts"]
              : [
                  "../node_modules/@kingsway/video-catalog/dist/render/index.d.ts",
                ]),
          "@kingsway/video-catalog/render/chrome":
            catalogTsPath ||
            (hasLocalCatalogSrc
              ? ["../../kingsway-video-catalog/src/render/chrome.ts"]
              : [
                  "../node_modules/@kingsway/video-catalog/dist/render/index.d.ts",
                ]),
          "@kingsway/video-catalog/render":
            catalogTsPath ||
            (hasLocalCatalogSrc
              ? ["../../kingsway-video-catalog/src/render/index.ts"]
              : [
                  "../node_modules/@kingsway/video-catalog/dist/render/index.d.ts",
                ]),
        },
      },
    },
  },

  build: {
    transpile: ["@kingsway/video-catalog"],
  },

  vite: {
    build: {
      cssCodeSplit: true,
    },
    css: {
      preprocessorOptions: {
        scss: {
          additionalData: '@use "@/assets/styles/variables.scss" as *;',
        },
      },
    },
    // 客户端代理配置
    server: {
      // 允许读取同级 SSOT 源码（alias @kingsway/video-catalog → ../kingsway-video-catalog）
      fs: {
        allow: [
          fileURLToPath(new URL(".", import.meta.url)),
          ...catalogFsAllow,
        ],
      },
      proxy: proxyOptions,
    },
    optimizeDeps: {
      // 本地开发直连 SSOT 源码，避免 dist 过期
      exclude: ["@kingsway/video-catalog"],
    },
    resolve: {
      dedupe: ["vue"],
      alias: {
        ...(cloudflareServerAliases as Record<string, string>),
        ...catalogSrcAliases,
        ...catalogStubAliases,
      },
    },
    plugins: [
      AutoImport({
        // 仅自动导入 API，不注入样式，避免 SSR 时 Node 无法加载 .css
        resolvers: [ElementPlusResolver({ importStyle: false })],
      }),
      Components({
        dirs: [],
        resolvers: [
          ElementPlusResolver({
            importStyle: "sass",
          }),
        ],
      }),
    ],
    base: publicPath,
  },

  // 服务端代理配置
  nitro: {
    // SSR 不打包真实 COS/OSS SDK（含 Node 依赖，Cloudflare Worker 打包会失败）
    alias: {
      "ali-oss": aliOssServerStub,
      "cos-js-sdk-v5": cosJsSdkServerStub,
      ...cloudflareServerAliases,
    },
    // NITRO_PRESET=cloudflare-pages 时由环境变量注入；兼容 Pages 去 .html 路由规则
    ...(isCloudflarePages
      ? {
          preset: "cloudflare-pages",
          autoSubfolderIndex: false,
          cloudflare: {
            nodeCompat: true,
            wrangler: {
              compatibility_date: "2025-03-12",
              compatibility_flags: ["nodejs_compat", "no_nodejs_compat_v2"],
            },
          },
        }
      : {}),
    devProxy: proxyOptions,
    // 添加全局请求头配置
    routeRules: {
      // 为所有路由添加 no-cache 配置
      "/**": {
        headers: {
          "Cache-Control": "no-cache",
        },
      },
      // CSS and JS assets
      "/_nuxt/**/*.{js,css,woff,woff2,ttf,otf}": {
        headers: {
          "Cache-Control": "public, max-age=31536000, immutable",
        },
      },
      // 心跳检测路由
      "/manage/discovery/heartbeat": {
        static: true,
        prerender: true,
        cache: false,
      },
      // 健康检查路由
      "/actuator/health": {
        static: true,
        prerender: true,
        cache: false,
      },
      // 机器人文本
      "/robots.txt": {
        static: true,
        prerender: true,
        cache: false,
      },
      // LLM 抓取说明（llms.txt 规范）
      "/llms.txt": {
        static: true,
        prerender: true,
        cache: false,
      },
      // 专栏页：生产环境 SSG+SWR；开发环境禁用缓存，避免 API 联调时命中旧页面
      "/column/**": import.meta.dev
        ? { ssr: true, prerender: false, cache: false }
        : {
            prerender: true,
            cache: {
              swr: true,
              maxAge: 60,
              varies: ["accept-language"],
            },
          },
      "/column/**/play/**": {
        ssr: true,
        prerender: false,
        ...(import.meta.dev ? { cache: false } : {}),
      },
    },
    // 启用压缩
    compressPublicAssets: true,
  },

  experimental: {
    payloadExtraction: false,
    componentIslands: true,
  },

  // 配置路由
  router: {
    options: {
      strict: false,
    },
  },

  compatibilityDate: "2025-03-12",

  i18n: {
    langDir: "locales",
    locales: [
      {
        code: "es",
        iso: "es-MX",
        file: "es.ts",
        name: "Español",
      },
      {
        code: "en",
        iso: "en-US",
        file: "en.ts",
        name: "English",
      },
      {
        code: "zh_CN",
        iso: "zh-CN",
        file: "zh_CN.ts",
        name: "简体中文",
      },
    ],
    defaultLocale: "es",
    strategy: "no_prefix",
    detectBrowserLanguage: false,
  },

  plugins: [
    "~/plugins/router.ts",
    "~/plugins/provide-env.ts",
    "~/plugins/head.ts",
  ],
});
