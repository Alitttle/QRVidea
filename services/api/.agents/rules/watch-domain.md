# 酷播云有两个「观看域」，拼接链接时别混用

`polyv-cuplayer-node` 里同时存在两个观看域配置，用途完全不同：

| 配置 | dev/test | pre / prod | 用途 | 承载路径 |
|---|---|---|---|---|
| `config.watchDomain` | `https://test-watch.cuplayer.com` | `https://pre-watch.52player.net` / `https://watch.52player.net` | **cuplayer-watch Nuxt 应用**的域：专栏、自定义页面、**素材预览页** | `/column/**`、`/custom-page/**`、`/material/**` |
| `config.playerWatchDomain`（= admin 的 `VITE_PLAYER_WATCH_DOMAIN`） | `develop-3-my.polyv.net` | `go.plvideo.cn` | **旧视频观看页**的域（`/front/video/view?vid=`，由手机版反代） | `/front/video/view` |

## 规则

- 拼**视频观看链接**（`/front/video/view?vid=`，如 `getViewLink`）→ 用 `playerWatchDomain`（`ViewUrlService.getDefaultWatchOrigin()`）。
- 拼**专栏 / 自定义页面 / 素材预览页**链接 → 用 `watchDomain`（`ViewUrlService.getDefaultWatchAppOrigin()`）；素材分享链接 `shareUrl` 必须走后者。
- 反过来会 404：`{playerWatchDomain}/material/{id}` 在观看应用上不存在（2026-10 实测 `https://develop-3-my.polyv.net/material/...` 返回「页面找不到」）。
- 复用「观看链接」相关逻辑时，**先确认它兜底到哪个域**——`resolveWatchOriginByCcUserId()` 是视频口径（兜底 `playerWatchDomain`），不要拿它给素材页拼链接（#23525 踩过：拼成 `develop-3-my.polyv.net/material/{id}` → 404）。
- 自定义域名（`custom_domain.aliasName` 且 `status=enabled`）生效时，两条链路的 Host 都换成 alias；`custom_domain.user_id` 存 **unionid**，而 `material.userid` / 视频 `ccUserId` 存点播 userid → 需要 `UnionUserManager.getUnionIdByVodUserId()` 映射。
- **平台保留域**（视为平台默认域、无需 `assert-access`）：`watch.52player.net`、`pre-watch.52player.net`、`watch.cuplayer.com`、`test-watch.cuplayer.com`、`localhost`（真源：`src/custom-domain/utils/domain-name.util.ts`；watch 端对应 `server/utils/platformWatchConfig.ts`）。
- 自定义域下的 `/material/*` 需要 `pageType: 'material'` 的 `POST /watch-resolver/assert-access`（见 `src/custom-domain/watch-resolver.service.ts`）。

## 参考实现

- `src/video/view-url.service.ts`：`getDefaultWatchOrigin()`（视频）/ `getDefaultWatchAppOrigin()`（观看应用）；`attachViewUrls`（视频）vs `attachMaterialShareUrls`（素材预览页）。
- 兜底顺序：自定义域 alias → 平台默认域；解析失败一律**降级不抛异常**（不影响列表接口）。
