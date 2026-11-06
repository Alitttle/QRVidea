# Apollo → src/config 迁移对照

已移除 `ctrip-apollo` 与 `src/common/apollo`。

**MySQL / Redis** 按环境写在 `local.ts` / `development.ts` / `production.ts` 的 `dataSource` 中（与 `global-live-server` 同机同账号）。点播库名：`cuplayer` / `polyv` / `polyv_analytics`。

其它字段请在环境文件中覆盖，或修改 `defaults.ts` 占位。

## MySQL（`dataSource.mysql`）

| 原 Apollo key | 配置路径 |
|---------------|----------|
| `vod.mysql.cuplayer.url` | `dataSource.mysql.cuplayer.url` |
| `vod.mysql.cuplayer.username` | `dataSource.mysql.cuplayer.username` |
| `vod.mysql.cuplayer.password` | `dataSource.mysql.cuplayer.password` |
| `vod.mysql.primary.*` | `dataSource.mysql.primary.*` |
| `vod.mysql.analytics.*` | `dataSource.mysql.analytics.*` |

`local` 环境下 TypeORM 仍强制连 `127.0.0.1:3306` / `root` / 空密码（与旧逻辑一致）。

## Redis（`dataSource.redis`）

| 原 Apollo key | 配置路径 |
|---------------|----------|
| `vod.redis.host` / `port` / `password` | `dataSource.redis.singlepoint` |
| `vod.redis.v2.host` / `port` | `dataSource.redis.vodV2` |
| `vod.redis.singlepoint.host` / `port` | `dataSource.redis.singlepoint` |
| `vod.redis.singlepoint.*`（主 Redis） | 同上；`local` 下 `getRedisSetting()` 固定 `127.0.0.1:6379` |

## 其它

| 原 Apollo key | 配置字段 |
|---------------|----------|
| `register.email.default.generate-template` | `registerEmailDefaultTemplate` |
| `wx.applet.*` | `wxAppletLogin` |
| `aliyun.oss.*` | `legacyAliyunOss` |
| `backend.aliyun` 命名空间 | `imageAliyunBuckets`（扁平键值） |
| `video.df-num-map` | `videoDfnNumMap` |
| `force-use.userid-catatree-status-idx.user-ids` | `forceUseUseridCatatreeStatusIdxUserIds` |
| `album.group.max-video-limit` | `albumGroupMaxVideoLimit` |

代码仍通过 `src/config/runtime-settings` 访问（兼容原 `apollo` 方法名）。
