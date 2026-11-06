# 素材分享（二维码/链接）与素材替换接口

覆盖两张单：

- **#23525** 所有类型素材支持生成二维码分享（非视频素材跳观看域素材预览页）；
- **#23526** 素材替换文件且链接与二维码不变（覆盖同一个 OSS 对象）。

决策依据见 `~/.agents/feature-runs/feature-material-qr-and-replace-23525/CONTEXT.md` 的 D1–D6，
实现契约见同目录 `docs/execution-plan.md`。

---

## `GET /material/list`（既有接口扩展）

素材列表 items 新增 `shareUrl`：

| 字段 | 说明 |
|------|------|
| `shareUrl` | 非视频素材：`{观看域 \| 自定义域名}/material/{materialId}`（**不带** `entry=qrcode`，二维码侧再拼）；`type=video` 固定为空串（D1：视频分享走安全视频观看链接） |

- origin 由 `ViewUrlService.resolveMaterialShareOriginByCcUserId(ccUserId)` 解析，一次请求只解析一次；
- **平台默认域 = `config.watchDomain`**（dev/test `https://test-watch.cuplayer.com`、pre `https://pre-watch.52player.net`、prod `https://watch.52player.net`）——即 cuplayer-watch 应用（`/column`、`/custom-page`、`/material`）的域，对齐 PC 的 `VITE_WATCH_DOMAIN`；
  **不要用 `config.playerWatchDomain`**（`develop-3-my.polyv.net` / `go.plvideo.cn`）：那是旧视频观看页 `/front/video/view` 的域，不承载 `/material/:id`，拼错会 404；
- 已生效自定义域名（`custom_domain.status = enabled` 且有 `aliasName`）优先用 alias；`custom_domain.user_id` 存 unionid，需先做 `ccUserId → unionid` 映射（与视频观看链接同一套判定）；
- 解析失败 / 未注入 `ViewUrlService` 时降级为空串，不影响列表接口。

---

## `GET /material/preview/:materialId`（**免登录公开**）

扫码打开的素材预览页数据源。**不挂 `ManageAuthGuard`**（独立 `MaterialPreviewController`）。

### Path

| 参数 | 说明 |
|------|------|
| `materialId` | 素材 UUID |

### 响应 `data`

| 字段 | 类型 | 说明 |
|------|------|------|
| `materialId` | string | 素材 id |
| `type` | `'pdf' \| 'audio' \| 'image'` | 素材类型（video 不支持预览） |
| `title` | string | 素材标题 |
| `originalFilename` | string | 原始文件名 |
| `fileSize` | number | 字节数 |
| `mimeType` | string \| null | MIME |
| `fileUrl` | string | 文件直链（素材 CDN 域），供页面「下载」按钮直指源文件 |
| `userid` | string | 素材归属主账号（ccUserId），观看页据此拉客户页脚 |

### 失败

**只有 `status === 'success'` 的素材可被预览**，以下情况一律抛出 HTTP **404**：素材不存在、
`status !== 'success'`（`deleted` / `preuploading` / `error`）、`type === 'video'`。

不返回 `shareUrl`（页面本身就是该地址）。

---

## `GET /cos/get-meterial-credential`（ManageAuthGuard，R-F2 扩展）

素材上传凭证。查询参数：

| 参数 | 必填 | 说明 |
|------|------|------|
| `hasDate` | 否 | `Y`（默认）上传目录含日期；`N` 不含 |
| `type` | 否 | `image` / `audio` / `pdf`。传了响应额外带 `maxFileSize`（该类型上限，与上传/替换/小程序同一真源）；**不传时响应形状不变**（向后兼容） |

`type` 非以上三类（含 `video` / `html` / 未知值）→ 400。

```json
{
  "status": "success",
  "data": {
    "accessKeyId": "...",
    "accessKeySecret": "...",
    "securityToken": "...",
    "dir": "userid/uploadmaterial/20261008/",
    "bucket": "cuplayer-material",
    "endpoint": "oss-cn-shenzhen.aliyuncs.com",
    "domain": "cuplayer-material.oss-cn-shenzhen.aliyuncs.com",
    "cdnDomain": "...",
    "maxFileSize": 52428800
  }
}
```

前端（`cuplayer-admin` 上传/替换弹窗）优先用服务端下发的 `maxFileSize`，仅在服务端未下发时回退本地
`MATERIAL_SIZE_LIMITS` 兜底表。服务端 finalize 阶段（`uploadMaterialSuccess` / `replaceMaterialSuccess`）
仍以 OSS 对象真实大小为准再次强制上限，不依赖前端校验。

---

## `POST /material/:materialId/replace`（ManageAuthGuard）

取素材替换上传凭证。**只支持 `pdf` / `audio` / `image`**（`video` 走安全视频已有「视频替换」）。

### 校验

素材存在且属于当前用户、`status === 'success'`、类型可替换；不满足返回 `portResult.fail(<原因>)`。

### 响应 `data`

| 字段 | 说明 |
|------|------|
| `targetKey` | 素材当前 OSS object key（替换后仍是它，链接不变） |
| `tempKey` | 临时 object key：`<userid>/uploadmaterial/<YYYYMMDD>/replace-tmp/<materialId>-<random>.<ext>`，扩展名与素材一致 |
| `maxFileSize` | 允许上传的最大字节数，来自唯一真源 `resolveMaterialMaxFileSize`（image 50MB / audio 200MB / pdf 100MB） |
| `upload.AccessKeyId` / `upload.AccessKeySecret` / `upload.SecurityToken` | 素材桶 STS 临时凭证 |
| `upload.bucket` | `cuplayer-material` |
| `upload.endpoint` | `oss-cn-shenzhen.aliyuncs.com` |
| `upload.domain` | `cuplayer-material.oss-cn-shenzhen.aliyuncs.com` |
| `upload.cdnDomain` | 素材 CDN 域（`config.materialCdnDomain`） |

前端用该凭证把新文件直传到 `tempKey`（**同类型、同扩展名**）。

---

## `POST /material/:materialId/replace-success`（ManageAuthGuard）

替换成功上报。body：`{ tempKey, fileName, fileSize }`。

> **`fileName` ≤ 200 字符**（`ReplaceMaterialSuccessDto.fileName @MaxLength(200)`，与 `material.title varchar(200)` 同口径）：
> 名称 = 文件名去扩展名，文件名超长必然让派生的 `title` 超列长（M1），故超长直接在 DTO 层 400。
> 前端**不自写长度校验**：输入框类场景用 `@polyv/vue-components` 的组件参数（如 `pwc-input :maxlength="200"`）限长，
> 文件选择类场景（替换弹窗选文件）由本接口的 DTO 兜底（超长→ 400）。

> **`fileSize` 仅为参考值**（R-F2）：服务端不信任客户端上报的大小，改用 OSS 对象真实大小
> （`AliOssService.headObjectSize` 读 `content-length`）做上限校验与入库；
> 只有 `head` 拿不到对象（不存在 / STS 读权限波动 / 网络异常）时才降级用 `fileSize`，且不阻塞替换。

服务端流程（D3 + R-F2）：

1. 校验素材归属/类型；`tempKey` 必须落在该素材的 `replace-tmp` 目录且与原文件同扩展名（**不信任客户端传 targetKey**）；
2. **大小上限强制（R-F2）**：对 `tempKey` 取对象真实大小；`> resolveMaterialMaxFileSize(type)`（唯一真源，image 50MB / audio 200MB / pdf 100MB）→ 删临时对象 + `fail('文件超过大小限制（最大 X）')`，**不覆盖原对象、不更新素材、不写审计、不刷缓存**；
3. `type === 'image'` → 用临时对象对外地址调 `censorService.pornIdentify`；不通过 → 删临时对象 + `fail('图片未通过内容安全审核')`，**不动原文件**；
4. 覆盖同一个 OSS 对象（`AliOssService.replaceObject`：CopyObject 优先，无权限时回落「取流 + put」，见风险 R1）；
5. 删除临时对象（失败不阻塞替换结果）；
6. 更新 `material`：`file_size`（**真实大小**）/ `original_filename` / `mime_type` / `lmodify`，并按 **D7** 同步 `title`
   —— `title` = 新文件名去扩展名（无扩展名/空文件名回落素材既有 `original_filename`），
   再按上传口径做 **同账号 + 同类型**唯一化（`generateUniqueTitle`，排除自身，重名自动追加 `(n)`）；
   `generateUniqueTitle` 内部按 `title` 列长（200）夹取基名并为 `(n)` 后缀预留长度，保证最终 `title` ≤ 200；
   `file_url` / `group_id` / `video_pool_id` 仍**不变**（二维码 / 直链指向的页面与地址不受影响）；
7. `spaceStatService.updateDiskspace({ userid, changeSpace: newSize - oldSize })` + 清空间缓存（`newSize` 用真实大小）；
8. 素材 CDN 刷新入队：OSS 域 `fileUrl` 与 `{materialCdnDomain}` 两个形态都入队（幂等，见 R3）；
9. **观看页缓存清除**：`WatchCdnPurgeService.purgeMaterialPages([{ materialId, ccUserId: userId }])`
   —— 预览页 `/material/:id` 是可缓存的 HTML，页面上的 `originalFilename` / `fileSize` 取自素材表，
   只刷素材文件 CDN 页面信息不会变新：
   - 平台默认观看域（`config.watchDomain`）：网宿按 URL 刷新 `{watchDomain}/material/{materialId}`
     单条 URL（不带 `?entry=qrcode`）；
   - 自定义域名：入 EO 刷新队列（`EO_WATCH_PURGE_QUEUE`，worker `flushEoPurgeQueue` 批量执行），
     用 `purge_url` 精确刷 `https://{alias}/material/{materialId}` 单条 URL；
     `custom_domain.user_id` 存 unionid，服务内部先做 `material.userid`（ccUserId）→ unionid 映射；
   - 只在 `production` / `preRelease` 真实刷（对齐专栏/自定义页的既有口径）；清除失败只记日志，不影响替换结果；
10. 审计：写入 `material_replace_log`（旧内容**不保留、不归档、不支持回滚**，D5）。

---

## `POST /material/:materialId/replace-cancel`（ManageAuthGuard）

body：`{ tempKey }`。校验后删除该素材临时目录下的临时对象（前端取消/失败时清理）。

---

## 观看页预览页缓存清除（替换 / 删除 / 改名共用）

素材预览页 `{观看域 | 自定义域名}/material/{materialId}` 是**可缓存的 HTML**，页面上的
`title` / `originalFilename` / `fileSize` 都取自素材表。因此凡是会让页面内容或可访问性变化的写操作，
都要清该页缓存（统一入口：`MaterialService.purgeMaterialWatchPages` → `WatchCdnPurgeService.purgeMaterialPages`）：

| 触发 | 场景 | 不清会怎样 |
|------|------|------------|
| `replace-success` 成功 | 文件名/大小变了 | 页面信息停在替换前 |
| `batch-delete` 软删除成功 | 页面已不可访问（接口 404） | CDN 里的旧 HTML 在 TTL 内仍可被扫码打开 |
| `PUT /material/:materialId` 改了标题 | `<title>` / `h1` 变了（D10：改名遇重名自动唯一化，排除自身） | 页面显示旧标题 |

规则：

- 只对**非 video** 素材清（video 无 `/material/:id` 预览页，走安全视频观看链接）；
- 平台默认观看域：网宿按 URL 刷 `{config.watchDomain}/material/{materialId}` 单条 URL；
- 自定义域名：入 EO 刷新队列（`EO_WATCH_PURGE_QUEUE` → worker `flushEoPurgeQueue`），
  用 `purge_url` 精确刷 `https://{alias}/material/{materialId}` 单条 URL；
  `custom_domain.user_id` 存 unionid，服务内部先做 `material.userid`（ccUserId）→ unionid 映射。
  **为何不是目录前缀**：专栏（`/column/{rid}/`）与自定义页（`/custom-page/{dir}/`）由 Nuxt 预渲染产出
  目录式文件，才用 `purge_prefix`；素材预览页是 SSR（`nuxt.config.ts` 对 `/material/**` 配
  `ssr: true` / `prerender: false`），实际 URL 就是 `/material/{materialId}`，不带结尾 `/`，
  前缀刷新命中不了。不同 Type 的 target 不会混在一个 `CreatePurgeTask` 请求里（分 Type 分组提交）。
- 只刷不带 query 的页面 URL：`?entry=qrcode` 仅作来源统计、不参与缓存键，不单独刷
  （Operator 裁决，R-F1 修订）；若后续发现某 CDN 配置把 query 计入缓存键，再把该条加回
  （改动仅在 `purgeMaterialPages` / `buildMaterialWatchEoUrls`）。
- **只在 `production` / `preRelease` 真刷**（对齐专栏/自定义页的既有 env gate）；
- 清除失败只记日志，不影响主流程结果。

---

## DB

新表 `material_replace_log`（cuplayer 库），建表 SQL：`db/2026-09-29-material-replace-log.sql`；
实体：`src/material/entity/material-replace-log.entity.ts`。

| 列 | 说明 |
|------|------|
| `material_id` | 素材 id |
| `userid` | 主账号（ccUserId） |
| `operator` | 子账号 userid；主账号操作为 NULL |
| `old_filename` / `new_filename` | 替换前后原始文件名 |
| `old_file_size` / `new_file_size` | 替换前后字节数 |
| `mime_type` | 替换后 MIME |
| `object_key` | 被覆盖的 OSS key（替换前后同一个） |
| `client_ip` | 操作 IP |
| `ptime` | 替换时间 |

---

## 自定义域 `POST /watch-resolver/assert-access`

`pageType` 增加 `'material'`：按 `materialId` 查 `material`（排除 `deleted`）→
`unionUserManager.getUnionIdByVodUserId(material.userid)` → 与 `custom_domain.user_id`(unionid) 比对归属。
