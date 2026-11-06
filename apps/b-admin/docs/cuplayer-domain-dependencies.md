# cuplayer-admin 域名依赖汇总

> 扫描范围：`cuplayer-admin/src`、`cuplayer-admin/env`、`cuplayer-admin/polyv.config.mjs`（不含 `dist/` 构建产物）  
> 生成时间：2026-06-25

本文档汇总管理后台对 `my.cuplayer.com`、`www.cuplayer.com`、`v.cuplayer.com`、`api.cuplayer.com` 及相关子域的依赖，便于墨西哥环境或品牌独立时逐项替换。

---

## 一、环境变量（按构建环境）

| 变量                                    | prod                         | test                              | pre                              | dev（墨西哥）                                 | 说明                             |
| --------------------------------------- | ---------------------------- | --------------------------------- | -------------------------------- | --------------------------------------------- | -------------------------------- |
| `API_HOST`                              | `https://api.cuplayer.com`   | `https://test-api.cuplayer.com`   | `https://pre-api.cuplayer.com`   | `https://test-mexico.kingswayvideo.com`       | 所有 REST 接口 baseUrl           |
| `WEB_DOMAIN`                            | `https://v.cuplayer.com/v4`  | `https://test-v.cuplayer.com/v4`  | `https://pre-v.cuplayer.com/v4`  | `https://test-mexico-admin.kingswayvideo.com` | 管理端访问域名；401/403 跳登录页 |
| `WATCH_DOMAIN`                          | `https://watch.52player.net` | `https://test-watch.cuplayer.com` | `https://pre-watch.52player.net` | `https://test-m.kingswayvideo.com`            | 专栏二维码/链接                  |
| 构建 `publicPath`（`polyv.config.mjs`） | `https://v.cuplayer.com/v4/` | `https://test-v.cuplayer.com/v4/` | `https://pre-v.cuplayer.com/v4/` | `test-mexico-admin.kingswayvideo.com`         | 非 serve 模式静态资源 base       |

配置文件路径：

- `env/.env.prod`
- `env/.env.test`
- `env/.env.pre`
- `env/.env.dev`
- `env/.env.local.example`（本机：`API_HOST=http://127.0.0.1:3015`）

---

## 二、my.cuplayer.com

**源码中已无 `my.cuplayer.com` 硬编码**（历史：`foolter.vue` 页脚默认链接、`env-redirect.ts` 鉴权跳转均已改为 `WEB_DOMAIN` + hash 路由）。

| 类型 | 文件 | 行为 | 目标 URL |
| ---- | ---- | ---- | -------- |
| —    | —    | —    | —        |

说明：

- 开发环境（`IS_DEV`）鉴权失败跳 `/dev-login.html`；非 dev 跳 `${WEB_DOMAIN}/#/login`（见第四节 4.2）。
- 分享页页脚默认注册链接见 `src/pages/global-setting/foolter.vue`，默认 `${WEB_DOMAIN}/#/register`（dev 下为当前 origin）。
- 页脚真实值由接口 `GET /video/get-share-page-foolter` 拉取；保存走 `POST /video/share-page/update`（`API_HOST`）。

---

## 三、api.cuplayer.com（及 test-api / pre-api）

### 3.1 统一请求入口

| 文件                               | 用法                                                                                                 |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `src/request/index.ts`             | `export const request = new BaseRestfulAPI(import.meta.env.API_HOST)`                                |
| `src/apis/auth.ts`                 | Google OAuth 跳转：`${API_HOST}/auth/login/google?redirectUrl=...`                                   |
| `src/apis/custom-page.ts`          | SSE：`fetch(\`${API_HOST}/custom-page/chat\`)`、`fetch(\`${API_HOST}/custom-page/llm/modify-text\`)` |
| `src/apis/video-column.ts`         | 白名单下载：`${API_HOST}/whitelist/download-failed/...`                                              |
| `src/apis/column-form-template.ts` | 表单记录下载：`${API_HOST}/column-form-template/download?...`                                        |

### 3.2 自定义页运行时注入 API_HOST

以下模块把 `import.meta.env.API_HOST` 注入到发布页/编辑器运行时脚本，用户端页面会请求同一 API：

| 文件                                                   | 说明                                                          |
| ------------------------------------------------------ | ------------------------------------------------------------- |
| `src/pages/custom-page/tools/build-full-html.ts`       | 构建完整 HTML 时写入 `apiHost`                                |
| `src/pages/custom-page/plugins/rich-text-editor.ts`    | 富文本编辑器运行时                                            |
| `src/pages/custom-page/plugins/viewer-form.ts`         | 观众表单插件                                                  |
| `src/pages/custom-page/plugins/category.ts`            | 分类预设：树/列表接口 `API_HOST + '/user-video-category/...'` |
| `src/pages/custom-page/plugins/column-preset-apply.ts` | `data-api-host` 属性                                          |

### 3.3 全部 REST 接口路径（相对 `API_HOST`）

按 `src/apis/` 模块归类，生产环境实际请求形如 `https://api.cuplayer.com<path>`：

**auth.ts**

- `POST /auth/login`、`/auth/register`、`/auth/register/email`
- `GET /auth/kaptcha`
- `POST /auth/send-reset-password-email`、`/auth/reset-password`、`/auth/logout`、`/auth/complete-information`
- 浏览器跳转：`GET /auth/login/google`

**billing.ts**

- `GET /billing/packages`、`/billing/my-package`
- `POST /billing/checkout`、`/billing/payments/reconcile`
- `GET /billing/checkout/:sessionId/status`

**user.ts**

- `GET /user/get-user`
- `POST /user/update-profile`、`/user/change-password`、`/user/set-password`
- `GET /secure/uploadvideo_v2/main-info`

**secure-video.ts**

- `GET /v3/video/list`、`/video/get-video-list`、`/video/get-video-info`、`/secure/uploadvideo_v2/space-check`
- `POST /video/upload`、`/video/upload-success`、`/video/upload-fail`、`/video/cancel-upload`、`/video/upload-heartbeat`
- `POST /video/delete-video`、`/video/recover-video`、`/video/delete_videos`
- `POST /video/save-video-config`、`/video/save-play-profile`、`/video/modify-video-base`、`/video/cover-upload`
- `GET /video/get-share-page-foolter`、`/video/get-host-setting`
- `POST /video/share-page/update`、`/video/secure/setting/host_setting_save`、`/video/secure/setting/video`
- `GET /cos/get-upload-credential`

**secure-category.ts** — `/cata/*`

**album.ts** — `/album/*`

**material.ts** — `/material/*`、`/cos/get-meterial-credential`

**video-column.ts** — `/video-column/*`、`/whitelist/*`

**user-video-category.ts** — `/user-video-category/*`

**viewer.ts** — `/viewer/*`

**tag.ts** — `/vtag/*`

**custom-page.ts** — `/custom-page/*`（含 chat、llm 的 fetch）

**column-form-template.ts** — `/column-form-template/*`

---

## 四、v.cuplayer.com（及 test-v / pre-v）

### 4.1 环境变量 / 构建

| 文件               | 依赖                                          | 说明                |
| ------------------ | --------------------------------------------- | ------------------- |
| `env/.env.prod`    | `WEB_DOMAIN = https://v.cuplayer.com/v4`      | 生产管理端域名      |
| `env/.env.test`    | `WEB_DOMAIN = https://test-v.cuplayer.com/v4` | 测试                |
| `env/.env.pre`     | `WEB_DOMAIN = https://pre-v.cuplayer.com/v4`  | 预发                |
| `polyv.config.mjs` | `getBase()` 返回 `v.cuplayer.com/v4/` 等      | 构建产物 publicPath |

### 4.2 登录 / 注册页跳转（间接依赖 WEB_DOMAIN）

| 文件                                          | 行为                                                                                             |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `src/utils/login-page-href.ts`                | `resolveLoginPageHref` → 非 dev：`${WEB_DOMAIN}/#/login`；dev：当前 origin + `/#/login`          |
| 同上                                          | `resolveRegisterPageHref` → 非 dev：`${WEB_DOMAIN}/#/register`；dev：当前 origin + `/#/register` |
| `src/hooks/env-redirect.ts`                   | 鉴权失败整页跳转（非 dev 走 `resolveRedirectToLoginHref`）                                       |
| `src/request/plugin/auth-fail-request.ts`     | 接口 `code=401` 或 `11` 时调用 `redirectToLogin()`                                               |
| `src/request/plugin/request-error-message.ts` | 接口 `code=401/403` 时 `window.location.href = loginPageHref()`                                  |
| `src/pages/global-setting/foolter.vue`        | 分享页页脚默认链接（路由 `/secure/global-setting/footer`）默认注册 URL                           |

注册页路由：`/register`（`src/router/index.ts` → `src/pages/login.vue`）。

注意：未登录跳转已统一为 `WEB_DOMAIN` hash 登录页（`auth-fail-request` 与 `request-error-message` 均经 `login-page-href.ts`）。

### 4.3 支付 iframe（历史遗留，当前未在页面引用）

| 文件                                    | 硬编码                                                    | 状态                                             |
| --------------------------------------- | --------------------------------------------------------- | ------------------------------------------------ |
| `src/constants/payment-embed.ts`        | `CUPLAYER_PAYMENT_DOC_ORIGIN = 'https://v.cuplayer.com'`  | `postMessage` 目标 origin                        |
| `src/pages/account/upgrade-checkout.ts` | 注释：已改为 Stripe Checkout，替代 v.cuplayer 支付 iframe | 升级页走 `billing/checkout` 返回的 `checkoutUrl` |

`payment-embed.ts` 目前仅被 `tests/payment-embed-message.test.ts` 引用，**无 Vue 页面 import**。

---

## 五、www.cuplayer.com

**均为外链跳转或文案中的链接**，不发起 API 请求。按功能分类如下。

### 5.1 登录 / 注册 / 认证壳

| 页面/组件                            | 路由                  | 链接                         |
| ------------------------------------ | --------------------- | ---------------------------- |
| `src/pages/login.vue`                | `/login`、`/register` | 用户协议、隐私政策、官网首页 |
| `src/pages/auth/auth-page-shell.vue` | 忘记密码、重置密码等  | 官网首页                     |

具体 URL：

- `https://www.cuplayer.com/agreement/index.html`
- `https://www.cuplayer.com/agreement/policy.html`
- `https://www.cuplayer.com/`

### 5.2 布局导航

| 文件                                    | 链接               |
| --------------------------------------- | ------------------ |
| `src/layout/components/top-nav-bar.vue` | 官网首页、`/help/` |

### 5.3 概览页

| 文件                           | 路由                | 链接                   |
| ------------------------------ | ------------------- | ---------------------- |
| `src/pages/overview/index.vue` | `/overview`（概览） | 帮助中心及多篇帮助文档 |

- `https://www.cuplayer.com/help/`
- `.../help-single-video.html`、`help-list-video.html`、`help-website-code.html`、`help-weixin-link.html`

### 5.4 账号升级 / 套餐对比

| 文件                                   | 路由         | 链接                                  |
| -------------------------------------- | ------------ | ------------------------------------- |
| `src/pages/account/upgrade.vue`        | 账号升级     | `/price/?tid=info2`                   |
| `src/pages/account/compare-dialog.vue` | 套餐对比弹窗 | `/price/use.html?tid=info5`、`/down/` |

### 5.5 视频 / 专栏 / 专辑

| 文件                                            | 路由/场景 | 链接                                                                         |
| ----------------------------------------------- | --------- | ---------------------------------------------------------------------------- |
| `src/pages/video-column/index.vue`              | 专栏列表  | `help-column-list.html`、`/price/`                                           |
| `src/pages/secure-video/upload-video/index.vue` | 上传视频  | `/down/?f=bklink`、`/price/use.html?tid=info5`、`/effect/base/05273510.html` |
| `src/pages/secure-video/code-embed/index.vue`   | 嵌入代码  | `help-website-code.html?tid=info1/2/3`                                       |
| `src/pages/secure-album/album-collection.vue`   | 专辑合集  | `help-videoalbum-list.html`                                                  |

### 5.6 自定义页编辑器（输出到用户端页面）

| 文件                                                | 说明                   |
| --------------------------------------------------- | ---------------------- |
| `src/pages/custom-page/editor.vue`                  | 编辑器顶栏官网链接     |
| `src/pages/custom-page/tools/build-full-html.ts`    | 发布 HTML 页脚品牌链接 |
| `src/pages/custom-page/plugins/rich-text-editor.ts` | 富文本页脚品牌链接     |

均为：`https://www.cuplayer.com`

### 5.7 国际化文案（i18n，多语言包）

以下 key 内含 `www.cuplayer.com` 链接，通过 `v-html` 或 `t()` 渲染到页面：

| 语言文件                                                                           | Key / 场景                             | URL 类型                                                |
| ---------------------------------------------------------------------------------- | -------------------------------------- | ------------------------------------------------------- |
| `zh_CN.json`、`zh_TW.json`、`en_US.json`、`ja_JP.json`、`ko_KR.json`、`es_ES.json` | 身份认证相关 `tips1`、`tips3`          | `/agreement/auth-agreement.html`、`/contact/?tid=info4` |
| 同上                                                                               | `global_video_setting.host_help_line1` | 域名设置帮助示例（`http://www.cuplayer.com`）           |
| `src/pages/global-setting/host.vue`                                                | 路由 `/secure/global-setting/host`     | 展示 `host_help_line1`                                  |

辅助文件（非运行时）：`scripts/.es-locale-cache.json` 含相同字符串缓存。

---

## 六、其他 cuplayer 子域（env 中出现，非四类主域）

| 域名                      | 出现位置                                                     | 用途                |
| ------------------------- | ------------------------------------------------------------ | ------------------- |
| `test-watch.cuplayer.com` | `.env.test`、`build-full-html.ts`、`category.ts` 等 fallback | 观看页默认 fallback |
| `test-api.cuplayer.com`   | `.env.test`                                                  | 测试 API            |
| `pre-api.cuplayer.com`    | `.env.pre`                                                   | 预发 API            |
| `test-v.cuplayer.com`     | `.env.test`、`polyv.config.mjs`                              | 测试管理端          |
| `pre-v.cuplayer.com`      | `.env.pre`、`polyv.config.mjs`                               | 预发管理端          |

---

## 七、墨西哥 dev 环境已替换项

`env/.env.dev` 已将核心运行时域名改为 kingswayvideo：

- `API_HOST` → `test-mexico.kingswayvideo.com`
- `WEB_DOMAIN` → `test-mexico-admin.kingswayvideo.com`
- `WATCH_DOMAIN` → `test-m.kingswayvideo.com`

**仍未随 env 替换的硬编码**（第五节 www 外链）在墨西哥 dev 下仍可能指向国内 cuplayer 站点。

---

## 八、改造建议（优先级）

| 优先级 | 项                            | 建议                                                   |
| ------ | ----------------------------- | ------------------------------------------------------ |
| P1     | `www.cuplayer.com` 外链批量   | 抽到 `constants/brand.ts` 或 env `VITE_MARKETING_SITE` |
| P2     | i18n 内嵌 URL                 | 改为占位符 + 运行时拼接，避免多语言包重复硬编码        |
| P2     | `payment-embed.ts`            | 若确认不再使用 iframe 支付，可删除或改为 env           |
| P3     | `polyv.config.mjs` publicPath | 墨西哥 prod 构建需确认是否仍走 `v.cuplayer.com/v4/`    |

---

## 九、快速检索命令

```bash
# 四类主域硬编码
rg 'my\.cuplayer\.com|www\.cuplayer\.com|v\.cuplayer\.com|api\.cuplayer\.com' cuplayer-admin/src cuplayer-admin/env cuplayer-admin/polyv.config.mjs

# API_HOST 引用
rg 'API_HOST|import\.meta\.env\.API_HOST' cuplayer-admin/src

# WEB_DOMAIN 引用
rg 'WEB_DOMAIN|import\.meta\.env\.WEB_DOMAIN' cuplayer-admin/src
```
