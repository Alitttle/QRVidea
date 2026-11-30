# 2026-11-30 上线包：图片也能扫码观看 + 语言兜底

## 这次修了什么

搭档的分支（`fix/qrvidea-local-improvements-20261125`）把**视频**改成服务端短链分享，
但图片/音频/文件仍然只写进生成端浏览器的 IndexedDB，二维码指向 `#/tools/share/<id>`，
换手机必然找不到。本次按项目真实接口补齐：

| 改动 | 文件 | 说明 |
| --- | --- | --- |
| 图片走服务端分享 | `services/api/src/media/overview-video-share.service.ts` | 新增 `IMAGE_TYPES`（png/jpeg/webp/gif/avif），复用同一套 512 MB、7 天、私有桶 + `/source` 代理；显式拒绝 `image/svg+xml`（可内嵌脚本） |
| 前端按类型分流 | `apps/b-admin/src/utils/overview-video-share.ts` | `uploadSharedVideo` → `uploadSharedMedia`，MIME 缺失时按扩展名补全；`readSharedMedia` 用服务端 MIME 判断 `image`/`video` |
| 生成器 | `apps/b-admin/src/pages/overview/components/HomeGeneratorStudio.vue` | `type === 'video' \|\| type === 'image'` 都上传，图片不再标记为「仅本机」 |
| 分享页 | `apps/b-admin/src/pages/tools/share-view.vue` | 读取远程分享，图片渲染 `<img>` |
| 语言兜底 | `apps/b-admin/src/intl/i18n.ts`、`apps/a-site/app/i18n.js` | 新设备（扫码手机）没有本地选择时按 `navigator.languages` 推断，不再一律西语 |
| 接口地址兜底 | `apps/b-admin/public/trial-integration.js` | 运行时未注入 `apiHost` 时回落**同源** `/backend-api`，不再回落 `127.0.0.1:30015`（否则手机请求自己的回环地址） |

音频和文件仍是本机预览（服务端只接受视频与图片），生成时会保留「仅本机」提示。

## 上线前必须满足的环境变量

手机上传是**浏览器直传对象存储**，所以存储公网地址必须是手机能访问的域名，不能是回环地址：

| 容器 | 变量 | 期望值 |
| --- | --- | --- |
| `api` | `RUSTFS_PUBLIC_ENDPOINT` | `https://videa.qrveo.com` |
| `admin` | `VOD_RUSTFS_PUBLIC_ENDPOINT` | `https://videa.qrveo.com` |

`apply.py status` 会打印这两个变量的当前值（只打印地址，不打印密钥）。
如果显示 `(unset)` 或 `127.0.0.1:...`，先在你的 compose 里补上再执行 apply；
否则二维码能生成，但手机上传会失败。改完需要 `docker compose up -d api admin` 让容器带着新变量重建。

## 三条命令（WSL 终端）

```bash
# 1. 上传（约 13 MB）
scp /mnt/c/Users/10349/Documents/GitHub/QRVidea/deploy/hotfix-20261130/*.tar.gz \
    /mnt/c/Users/10349/Documents/GitHub/QRVidea/deploy/hotfix-20261130/apply.py \
    videa:/home/videaadmin/apps/qrvidea/incoming/hotfix-20261130/

# 2. 只读预检：容器、变量、公网基线
ssh -t videa 'cd /home/videaadmin/apps/qrvidea/incoming/hotfix-20261130 && \
  sudo python3 apply.py status'

# 3. 执行（备份 → 替换 → 重启 → 验收，失败自动回滚）
ssh -t videa 'cd /home/videaadmin/apps/qrvidea/incoming/hotfix-20261130 && \
  sudo python3 -u apply.py apply 2>&1 | tee apply.log'
```

第 2 步要确认：

- `site` / `admin` / `api` 三个容器都是 `running=True`，没有 `MISSING`
- 三个 payload 都是 `ok`
- `ENV api RUSTFS_PUBLIC_ENDPOINT` 与 `ENV admin VOD_RUSTFS_PUBLIC_ENDPOINT` 都是 `https://videa.qrveo.com`

第 3 步成功标志：

```
CHECK     site_home    OK status=200
CHECK     admin_app    OK status=200
CHECK     api_captcha  OK status=200
CHECK     share_grant  OK https://videa.qrveo.com/vod-upload
DEPLOYED_OK
```

`share_grant` 这一项是拿一次真实的图片上传授权（1 KB 探针，占 1 KB 配额，7 天自动过期）：
返回 200 说明**图片类型已被接受**，URL 是 `https://videa.qrveo.com/...` 说明**手机可以直传**。

若出现 `STORAGE_LOCAL_WARNING`，说明变量还没生效，按上一节配置后重跑 apply（脚本会归档旧目录再备份）。

## 上线后手机实测

1. 电脑：后台 → 概览 → 图像二维码 → 选一张 PNG/JPG（≤100 MB）→ 生成二维码
2. 用手机相机扫码，应直接看到图片（页面是 `/app/#/tools/share/v-<32位>`，图片走 `.../source` 代理）
3. 视频同理：选 mp4 → 生成 → 扫码播放，可拖动进度
4. 手机是中文系统时应显示中文界面；西语/英语系统对应切换
5. 音频/文件扫码仍会提示找不到——这是本次未改的范围

## 回滚

```bash
ssh -t videa 'cd /home/videaadmin/apps/qrvidea/incoming/hotfix-20261130 && \
  sudo python3 -u apply.py rollback'
```

只恢复这三个容器的文件并重启，不动数据库、对象存储、网关配置。备份在
`/home/videaadmin/apps/qrvidea/releases/hotfix-20261130/backup/`。

## 已知限制

1. 热更不是镜像发布，下次重建镜像会覆盖；这批改动需要合进镜像构建。
2. `overview-video-share` 的过期清理用的是 `@Cron`，但 `ScheduleModule.forRoot()` 只在
   `worker.module` 注册，API 进程里不会执行清理。Redis 记录 7 天自然过期，
   对象存储里的过期文件需要 worker 起来后才会被删除。
3. 本机构建产物：`apps/b-admin/dist` 用
   `MSYS_NO_PATHCONV=1 VITE_ADMIN_BASE_PATH=/app/ npm run build:private`；
   `pack.py` 会把 `index.html` 的根路径引用改写成 `/app/`（源码里是根路径写法）。
