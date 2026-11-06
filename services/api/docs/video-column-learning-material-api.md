# 专栏学习资料接口文档（PQYO-23574）

> 功能：专栏级学习资料（多份 PDF、可排序）+ 专栏级展示开关 + 观看端合并下发 + 素材删除关联预检。
> 决策：`CONTEXT.md` D1 / D2 / D7 / D9 / D10 / D11 / D16 / D17；实现：`docs/execution-plan.md` §4。

- 鉴权：管理端 `x-auth-token`（manage token）；观看端无需 token（与 `GET /video-column/:rid/videos` 同口径）。
- 响应统一 `portResult` 包裹：`{ status, message, statusCode, success, data }`。

## 1. 读取学习资料（管理端 / 观看端同路由）

```
GET /video-column/:id/learning-materials?vid=<videoPoolId>
```

- `:id`：观看端传专栏 `rid`（8 位字符串）；管理端可传 `rid` 或数字 `columnId`。
- 鉴权：`OptionalManageAuthGuard`
  - 带合法 manage token → 返回**管理端结构**（含 `invalid`，不过滤失效行，忽略 `enabled` 过滤）；
  - 不带 / 非法 token → 返回**观看端结构**（合并列表，带 `source`）。
- 服务端不做订阅校验（订阅门禁在观看页 UI 层）。

### 管理端响应 `data`

```json
{
  "enabled": true,
  "list": [
    {
      "materialId": "0d3cf14a-1f2b-4c5d-8e9f-0123456789ab",
      "title": "第一章课件",
      "originalFilename": "ch1.pdf",
      "fileSize": 1048576,
      "fileUrl": "https://material.example.com/ch1.pdf",
      "sortOrder": 1,
      "invalid": false
    }
  ]
}
```

- `list` 按 `sort_order` 升序；失效行**保留**（`invalid=true`，`material` 软删或查不到），保证后台可清理。

### 观看端响应 `data`

```json
{
  "enabled": true,
  "list": [
    { "materialId": "…", "title": "视频配套课件", "fileSize": 2048, "fileUrl": "https://…", "source": "video" },
    { "materialId": "…", "title": "第一章课件", "fileSize": 1048576, "fileUrl": "https://…", "source": "column" }
  ]
}
```

- 过滤：只返回 `material.status='success'`（软删静默过滤）。
- 开关：`learning_material_enabled=0` 时**不返回** `source='column'` 条目；`source='video'` 不受开关影响（D1）。
- 排序：`source='video'`（当前视频 `video_setting.pdf_material_id`，最多 1 条）在最前，其后按 `sort_order` 升序的专栏资料（D7-3）。
- `vid` 缺省 → 只返回专栏资料（观看页·专栏页无视频上下文，D9）。

## 2. 全量替换学习资料（管理端）

```
POST /video-column/:id/learning-materials
x-auth-token: <manage token>
Content-Type: application/json

{ "materialIds": ["uuid-1", "uuid-2"] }
```

- 语义：**全量替换**；数组顺序即 `sort_order`（1..n）；重复 id 去重；`[]` 表示清空。
- 事务内先删后插；返回最新管理端结构（同 §1）。
- 校验失败（`success=false`）：
  - `专栏不存在` / `专栏不属于当前用户`
  - `学习资料不存在或已被删除`
  - `学习资料仅支持 PDF 文档`
  - `所选文档当前不可用，请重新选择`
  - `学习资料不属于当前账号`

## 3. 展示开关（管理端）

```
POST /video-column/:id/learning-material-enabled
x-auth-token: <manage token>
Content-Type: application/json

{ "enabled": true }
```

- 写入 `video_column.learning_material_enabled`（新建默认 1 = 显示，D10）。
- 只控专栏级学习资料，不影响视频自带 PDF（D1）。

## 4. 素材变更的关联预检（D11）、关联行清理（D16）与观看端缓存失效（D17/D18）

```
POST /material/batch-delete
{ "materialIds": ["uuid-1"] }
```

- 若素材被专栏学习资料引用且未带 `force: true`：
  - **不执行删除**，返回 `success=false`，`message='素材已被专栏引用，请确认是否强制删除'`，
    `data.referenced = [{ materialId, columnId, columnName }]`。
- 管理后台据此弹确认弹层；点「强制删除」重新调用并带 `force: true`。
- `force: true` → **先删除 `video_column_learning_material` 中这些 `material_id` 的关联行，再**按现有逻辑软删
  （`material.status='deleted'`）。顺序说明（D16，2026-10-08）：素材在 `polyv` 库、关联表在 `cuplayer` 库，
  无法同一事务；失败时宁可「素材还在但已解绑」，不要「素材已删但关联悬空」，故先删关联行、后软删素材。
- 该关联行清理**不依赖预检分支**（本次即便没查到引用也照样执行），保证本次删除的素材一定被解绑，
  因此常规路径下专栏学习资料列表不再出现「已失效」行。
  边界：素材若在更早的流程里已被软删（`activeMaterials` 为空会提前 `return`），其悬空关联不会由本接口清理；
  关联表由本需求新建，不存在这类历史数据。
- 非常规路径（运维直接改库、账号注销、将来的新删除入口）仍可能留下悬空关联，此时后台照旧标「已失效」、
  观看侧查询按 `status` 过滤静默隐藏（D16 第 5 条，兜底保留）。
- **删素材同步失效观看端缓存（D17/D18）**：素材软删成功后，对「用到该素材」的专栏（rid 去重）失效观看端
  `GET /video-column/:rid/learning-materials` 的 Redis 缓存 —— 含专栏页 key（`缓存前缀:rid_`）与
  每个关联视频的播放页 key（`缓存前缀:rid_vid`）。因此被删资料**立即**从观看页消失，不必等 TTL（300s）。
  专栏的解析覆盖两路：① 专栏级资料绑定表 `video_column_learning_material`；② 视频级 PDF
  （`video_setting.pdf_material_id`，即该素材被专栏下某视频当作视频 PDF 时，播放页那条也立即消失）。
  无引用时无需清缓存；清缓存失败只记日志、**不影响删除接口返回成功**（素材已删是事实）。
- `force !== true` 且无引用 → 与改动前完全一致（返回不变；本次删除的 materialId 仍会执行关联行清理，无关联时影响 0 行）。
  注：清理只覆盖**本次查到**的素材；素材若在更早流程已被软删（`activeMaterials` 为空会提前 `return`），
  其悬空关联不会被本接口清理——关联表由本需求新建，不存在这类历史数据。

## 4.1 观看端学习资料缓存的写路径覆盖清单（D18）

观看端 `GET /video-column/:rid/learning-materials` 的 Redis 缓存单元是「专栏配置 + 素材内容」
（key：`缓存前缀:rid_`（专栏页）/ `缓存前缀:rid_vid`（播放页），TTL 300s）。
**已挂失效的写路径清单见下表**（与代码同步维护，权威副本另见
`docs/execution-plan.md` §4.3.4 与 `src/video-column/watch-learning-material-cache.ts` 头部注释）；
下表以外的写路径（运维直接改库、将来新增的写入口）不在本机制的覆盖范围内，仍可能要等 TTL（300s）。
每条已挂的写路径都含专栏页 key 与该专栏每个视频的播放页（`vid`）key。

| # | 写路径 | 触发条件 | 位置 |
|---|---|---|---|
| 1 | 保存资料 / 切换开关 | 始终 | `VideoColumnLearningMaterialService` |
| 2 | 删素材 | 始终（含「素材被当视频级 PDF」的专栏） | `MaterialService.deleteMaterial` |
| 3 | 替换素材 | 成功后（`fileUrl`/`fileSize`/`title` 变） | `MaterialService.replaceMaterialSuccess` |
| 4 | 改素材名 | title 真变时（与清素材预览页 CDN 同条件） | `MaterialService.updateMaterial` |
| 5 | 删专栏 | 删除成功；**清缓存早于删列**（`synchronize` 下删列会级联清 `classify_video`，晚清会漏掉 `前缀:rid_<vid>`） | `VideoColumnService.remove` / `batchRemove` |
| 6 | 改/清「视频自带 PDF」配置 | **每次保存都清**（`POST /video/save-video-config`；该接口 `upsert({ pdf_material_id: dto.pdfMaterialId \|\| null })` 是无条件写，字段缺省也会把 DB 清成 null，失效与写入对齐） | `VideoService.updateWechatPageInfo` |

素材 → 专栏的解析收敛在 `src/video-column/watch-learning-material-cache.ts` 的
`resolveColumnsUsingMaterial` 两路：① 绑定表 `video_column_learning_material ⋈ video_column`；
② 视频级 PDF `video_setting.pdf_material_id ⋈ classify_video ⋈ classify ⋈ video_column`。
第 6 条的「视频 → 专栏」解析用同文件的 `resolveColumnsUsingVideoPoolId`（复用同一段 join）。
清缓存失败只记日志、不抛错（数据已写入成功，不能因缓存问题让接口报错）。

## 5. 数据库

- 新表 `video_column_learning_material`：见 `db/2026-09-29-video-column-learning-material.sql`。
- `video_column` 新增列 `learning_material_enabled tinyint(1) NOT NULL DEFAULT 1`。
