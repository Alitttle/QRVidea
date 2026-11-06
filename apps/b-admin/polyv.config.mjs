import { defineConfig } from '@polyv/web-cli';
import { VueLoaderPlugin } from 'vue-loader';
import { codeInspectorPlugin } from 'code-inspector-plugin';
import path from 'node:path';
import { getPublicBase } from './scripts/get-public-base.mjs';

/** 私有化 / 本地 serve：相对路径，避免打到云 CDN */
export function resolveAdminPublicBase({
  isServe,
  assetsEnv,
  deployMode = process.env.VITE_DEPLOY_MODE,
  adminBasePath = process.env.VITE_ADMIN_BASE_PATH || '/'
}) {
  if (deployMode === 'private' || assetsEnv === 'private') {
    if (!/^\/(?:[a-zA-Z0-9_-]+\/)*$/.test(adminBasePath)) throw new Error('Invalid admin base path');
    return adminBasePath;
  }
  if (isServe) return '/';
  return getPublicBase(assetsEnv);
}

// 获取构建变量
const buildEnv = process.env.BUILD_ENV || 'prod';
// 运行环境
const runtimeEnv = ['dev', 'pre', 'prod'].includes(buildEnv)
  ? 'test'
  : buildEnv;
// 获取构建资源变量
const assetsEnv = process.env.ASSETS_ENV || runtimeEnv;
const isPrivateDeploy =
  process.env.VITE_DEPLOY_MODE === 'private' || assetsEnv === 'private';

const resolve = (dir) => path.resolve(import.meta.dirname, dir);

export default defineConfig(({ mode, command }) => {
  const isDev = mode !== 'master';
  const isServe = command === 'server';
  const base = resolveAdminPublicBase({ isServe, assetsEnv });
  const pages = {
    index: {
      entry: resolve('./src/index.ts'),
      html: resolve('./index.html')
    }
  };
  const devPlugins = [];
  const css = {};
  if (!isServe) {
    css.sass = {
      sassOptions: {
        style: 'compressed'
      }
    };
  } else {
    devPlugins.push(codeInspectorPlugin({ bundler: 'rspack' }));
  }
  return {
    pages,
    define: {
      IS_DEV: isServe
    },
    build: {
      base
    },
    css,
    stylelint: false,
    eslint: false,
    resolve: {
      alias: {
        '@utils': resolve('./node_modules/@polyv/utils/es'),
        '@': resolve('./src'),
        '@project': resolve('./src-project')
      }
    },
    experiments: {
      import: [
        {
          libraryName: '@polyv/polyv-ui',
          libraryDirectory: 'lib-admin',
          styleLibraryDirectory: 'lib-admin/theme'
        },
        {
          libraryName: 'vant',
          style: true
        }
      ]
    },
    loaders: [
      {
        test: /\.(?:js|mjs|ts)$/,
        loader: 'builtin:swc-loader',
        options: {
          jsc: {
            parser: {
              syntax: 'typescript'
            }
          }
        },
        type: 'javascript/auto',
        exclude: [resolve('node_modules')]
      },
      {
        test: /\.vue$/,
        loader: 'vue-loader',
        options: {
          prettify: false,
          experimentalInlineMatchResource: true
        }
      }
    ],
    plugins: [new VueLoaderPlugin()].concat(devPlugins),
    cdnOptions: {
      // 私有化必须打本地 Vue，禁止依赖 s4.videocc.net
      useLocal: isDev || isPrivateDeploy,
      modules: [
        {
          name: 'vue',
          var: 'Vue',
          path: isDev || isPrivateDeploy
            ? 'vue/2.x/vue-2.7.16.js'
            : 'vue/2.x/vue-2.7.16.runtime.min.js'
        }
      ],
      prodUrl: 'https://s4.videocc.net/library/',
      devUrl: 'https://s4.videocc.net/library/'
    }
  };
});
