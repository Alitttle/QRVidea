# Google Tag Manager 接入说明

容器 ID：`GTM-NTL9H4KJ`（Google 后台「手动添加 / 所有代码」方式给出的安装代码）。

## 1. 代码位置

安装代码插在每个页面 `<head>` 之后的第一个位置：

```html
<!-- Google Tag Manager -->
<script async src="https://www.googletagmanager.com/gtm.js?id=GTM-NTL9H4KJ"></script>
<script>
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
</script>
<!-- End Google Tag Manager -->
```

已覆盖的页面（`apps/a-site/app`）：

| 页面文件 | 路由 |
| --- | --- |
| `welcome.html` | `/` |
| `auth.html` | `/login`、`/register` |
| `solutions.html` | `/trial`、`/plans`、`/cases` |
| `viewer.html` | `/viewer/login` 等观看入口 |
| `privacy.html`、`terms.html` | `/privacy`、`/terms` |
| `recover.html` | `/recover`（该路由目前在网关侧 302 到后台找回密码页） |
| `faq/index.html` | `/faq` |
| `index.html` | 工作台外壳（`/dashboard`、`/pages` 等在网关侧也跳转到后台） |

`faq/index.html` 由 `faq/build.mjs` 生成，安装代码同时写进了该脚本的页面模板，重新构建不会被覆盖。

有意不加的页面：

- `custom-page/index.html`（GrapesJS 页面编辑器）与 `/platform-ops`（平台运维台）：内部工具、`noindex`，且沿用 `custom_pages.POLICY` 的严格 CSP。
- 用户发布页 `/q/<slug>`、相册/栏目观看页：这些响应用 `custom_pages.POLICY`，属于用户内容，保持 `script-src 'self'` 不放宽。
- `apps/b-admin`（`/app/`）与 `apps/b-watch`（`/watch/`）：独立的 Vue / Nuxt 应用，容器安装代码不同，本次未接入。

## 2. CSP 适配（必须一起发布）

站点 `server.py` 给所有响应下发 CSP。原来的 `script-src 'self'` 会拦掉 googletagmanager.com 和 GTM 注入的内联配置脚本，因此新增了 `SITE_HTML_POLICY`，只用于静态 HTML 页面：

- `script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://www.google-analytics.com https://www.googleadservices.com https://googleads.g.doubleclick.net`
- `connect-src` 增加 `*.googletagmanager.com`、`*.google-analytics.com`、`*.analytics.google.com`、`stats.g.doubleclick.net`、Google Ads 域
- `img-src` 增加同上像素域；`frame-src` 增加 `https://www.googletagmanager.com`（备用 noscript 嵌入）

`safe-inline` 是 GTM 容器内 GA4 / Ads 标签需要内联调用 `gtag()` 的前提。放宽范围仅限站点自身 HTML；用户发布页与自定义页仍使用 `custom_pages.POLICY`（`script-src 'self'`），未受影响。JSON/API 响应仍用原来的严格默认策略。

## 3. 验证

本地已验证（`QRVEO_PORT=8899 python server.py`）：

- `/`、`/login`、`/faq`、`/privacy`、`/trial` 均返回 200，HTML 内含容器安装代码，响应头为新的 `SITE_HTML_POLICY`。
- 浏览器打开首页后 `window.google_tag_manager` 存在、`dataLayer` 有记录、`gtm.js` 请求成功，控制台无 CSP 报错/警告。

线上验收（发布后）：

1. 浏览器打开 `https://videa.qrveo.com/`，DevTools Network 过滤 `gtm.js?id=GTM-NTL9H4KJ` 应为 200。
2. Console 执行 `Object.keys(window.google_tag_manager)` 应包含 `GTM-NTL9H4KJ`。
3. 用 GTM 后台「预览」连接线上地址，确认容器可连接。
4. 抓响应头 `Content-Security-Policy`，确认 `script-src` 含 `googletagmanager.com`。若 Nginx 额外 `add_header` 了另一条 CSP，浏览器会按两者交集执行，需要在网关侧同步放行。

## 4. 发布注意

本仓库的 a-site 站点文件是打进镜像的（`apps/a-site/Dockerfile` → `/site/app`）。本次改动的 `server.py` 需要进程重启才生效，因此发布必须重建 a-site 镜像，或按下节做一次受控热修。

热修脚本见 `deploy/prelaunch-20261124-gtm/`，只替换容器内 10 个文件并重启，保留数据卷；下次镜像发布时以镜像内容为准，热修会被覆盖。
