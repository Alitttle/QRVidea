---
name: watch-read-api-redis-cache
description: >
  专栏页、图文二维码页、cuplayer-watch 等访客观看端调用的后端读接口，实现时必须一并加 Redis 缓存。
  适用：新增/扩展 video-column 访客读接口、分享页页脚、自定义页配置、扫码分享后高频访问的无 manage-token 读接口；
  以及 polyv-cuplayer-node 后端开发完成前自检是否已加 @RedisCache 与删缓存逻辑。
---

# 观看页读接口必须加 Redis 缓存

**核心规则：** 凡是供 **专栏页**、**图文二维码页**、`cuplayer-watch` 等**访客观看端**调用的**读接口**，在实现功能时就要**一并加上 Redis 缓存**，不是等用户或 review 提醒才补。

典型场景：
- 专栏详情 / 订阅状态 / 视频列表等 `video-column` 访客读接口
- 分享页页脚、自定义页配置等被 `cuplayer-watch` 或图文页代理调用的读接口
- 其他无 manage-token、扫码/分享后高频访问的读接口

实现方式：优先用 `@RedisCache` 装饰器，见 `src/common/decorators/redisCache.ts`。

## 默认 checklist（与功能同 PR 完成）

1. **读方法加 `@RedisCache`**：`ttl` 通常 1 天（86400 秒），按 userId / rid / resourceId 等维度缓存。
2. **对应写/更新接口删缓存**：配置保存、发布、上下架等成功后 `deleteRedisCache(...)` 或 `invalidateXxxCache()`。
3. **key prefix 放 `redisStaticVal.ts`**（见下）；TTL 留在 service 本地。
4. **单测 mock Redis**：`jest.mock('../common/initRedis')`，避免装饰器挂起。

❌ Wrong: 只实现业务逻辑，观看页读接口裸查库；功能做完才被人指出「要加缓存」。

✅ Correct: 新增 `resolveForWatch` / 专栏访客读接口时，与 DTO、单测一起提交 `@RedisCache` + 更新时删缓存。

```typescript
@RedisCache({ ttl: 86400, prefix: SHARE_PAGE_FOOTER_FOR_WATCH_CACHE })
async resolveForWatch(userId: string) { /* ... */ }

// 管理端更新同一配置后
await deleteRedisCache('resolveForWatch', [userId], {
  prefix: SHARE_PAGE_FOOTER_FOR_WATCH_CACHE,
});
```

## `redisStaticVal.ts` 只放 key

**只放需要环境 prefix 的 Redis key**（生产/预发布共用 Redis 时用 `prefix + 'xxx'` 隔离环境）。

❌ 不要放 TTL、业务常量。

## 单位

- `RedisCache.ttl` 使用**秒**。
