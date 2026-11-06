# Cata 分类下「视频 + 专栏」关联与排序：中间表方案设计说明

本文档描述在**保留现有 Polyv `cata` 分类体系**的前提下，通过 **Cuplayer 侧中间表** 维护「某 `cataid` 下的内容成员」及**可拖拽顺序**，以支持视频与专栏**混排列表**与**分页**。供评审与实现前对齐使用。

---

## 一、背景与目标

### 1.1 现状

- **分类树**：`cata_*` 分表（按用户维度），树结构字段含 `cataid`、`parentid`、`catatree` 等，**线上已大量使用**。
- **视频与分类的关系**：**无独立关系表**，通过 **`video_pool.cataid`、`video_pool.catatree`** 表达直接分类与子树检索；列表常见 `ORDER BY ptime DESC` 等，**无统一的「分类内人工顺序」模型**。
- **`user_video_category` + `user_category_item`**：在 Cuplayer 中已实现「分类树 + 视频/专栏 + 排序」及 **`/user-video-category/*` 接口**；与 Polyv **`cata`** 曾并行。收敛为**只认 `cata` 树**后，可**保留现有 HTTP 路径与入参/出参形态**（前端已接入则**无需改接口**），仅将**底层实现**改为：`cata_*` 提供树数据、**新中间表**（如 `cata_content_item`）提供成员与 `sort_order`，**不再**以 `user_video_category` / `user_category_item` 为数据源（这两张表可在数据迁空后下线）。

### 1.2 目标

| 目标 | 说明 |
|------|------|
| 单一分类心智 | 数据上只保留 **`cata` 树**；若对外仍走 **`user-video-category` API**，则路径中的 **`categoryId` 与 Polyv `cataid` 对齐**（同一套 ID），避免两套目录 ID。 |
| 多类型挂载 | 同一 **`cataid`** 下可同时存在**视频**与**专栏**（及未来其它类型）；**列表只针对该 `cataid` 本身，不合并子分类**。 |
| 可改顺序 | 用户在**指定分类**下调整成员顺序，列表与分页与顺序一致。 |
| 兼容存量 | **不迁移 `cata` 树**；视频既有归类信息仍在 **`video_pool`**。 |

---

## 二、方案概览

在 **Cuplayer 库** 新增一张（或一组）**关联表**，语义为：

> **在某个用户的某个 `cataid`（Polyv 分类主键）下，挂载一条资源（视频 / 专栏 / …），并记录在该分类下的展示顺序。**

- **`cata` 表**：继续作为**唯一目录树**数据源，**不**在中间表中重复存储树节点。
- **`video_pool`**：继续维护 **`cataid`、`catatree`**，供现有按分类筛视频、移动分类、统计等逻辑使用。
- **中间表**：面向 **「分类内容列表 + 排序 + 混排分页」**；与 `video_pool` 对视频而言是 **增量信息**（顺序 + 与专栏的统一列表），需在写入路径上与 **`cataid` 变更**保持一致。

```
cata_* (Polyv)                    Cuplayer
┌─────────────┐                  ┌──────────────────────────┐
│ cataid 树    │ ◄── cataid ───► │ cata_*_content_item      │
└─────────────┘                  │  user_id, cataid,        │
       ▲                         │  item_type, ref,         │
       │ catatree/cataid         │  sort_order              │
       │                         └───────────┬──────────────┘
┌─────────────┐                              │
│ video_pool  │ ◄── 仍保留 cataid/catatree    │ video / column
└─────────────┘                              ▼
                                  video_setting / video_column
```

---

## 三、数据模型建议（草案）

表名可在实现时拟定，例如：**`cata_content_item`**（仅作下文引用）。

### 3.1 建议字段

| 字段 | 类型 | 说明 |
|------|------|------|
| `relation_id` | PK，自增 | 关系主键。 |
| `user_id` | varchar | 与 `cata` / `video_pool.userid` 对齐，便于索引与校验。 |
| `cataid` | bigint | Polyv 分类主键，**直接父分类**（与当前 `video_pool.cataid` 语义一致）。 |
| `item_type` | varchar | 如 `video`、`column`；扩展时加枚举值。 |
| `video_pool_id` | varchar，可空 | `item_type = video` 时必填；逻辑上关联 Cuplayer **`video_setting.video_pool_id`**（与现 **`user_category_item`** 通过 `VideoSetting` 关联方式一致）。 |
| `column_id` | int，可空 | `item_type = column` 时必填；FK 至 **`video_column.columnId`**。 |
| `sort_order` | int | 同分类内排序；**语义、算法与现网 `user_category_item.sort_order` 完全一致**（见 **§3.4**），且与专栏侧 `ClassifyVideo.order`、`classify.service` 中点插入规则对齐。 |
| `created_at` / `updated_at` | datetime | 审计。 |

**与 `video_setting`（视频）**：**并非**每个 Polyv 视频在 Cuplayer 里都有 **`video_setting`** 行。与现网 **`UserVideoCategoryService.addVideosToCategory`**（及同文件内添加视频逻辑）一致：在写入 **`cata_content_item`** / 建立 ORM 关联**之前**，按 `user_id` + `video_pool_id` 查询；**若不存在则 `create` 并 `save`**（如 `userId`、`video_pool_id`、`title` 取自 Polyv **`video_pool`** / 与现实现相同字段），**再**插入中间表。回填脚本、移分类双写、开放接口等凡涉及「视频进分类」的路径，均需遵守同一规则。

### 3.2 约束与索引（建议）

- **唯一约束**（避免重复挂载）  
  - `(user_id, cataid, video_pool_id)` 当 `item_type = video`  
  - `(user_id, cataid, column_id)` 当 `item_type = column`  
  实现上可用**部分唯一索引**（若 MySQL 版本支持）或应用层校验 + 联合唯一（可空列需注意）。
- **列表查询**：`(user_id, cataid, sort_order)` 联合索引；若排序稳定依赖 `relation_id`  tie-break，可将 **`relation_id` 纳入覆盖顺序**（见 §3.4）。

### 3.3 不包含的内容

- **不**在中间表存储 `catatree` 全路径（路径仍以 `cata` / `video_pool` 为准）。
- **不**用中间表替代 `cata` 树节点存储。

### 3.4 排序规则与算法（**须与 `UserVideoCategoryService` 保持一致**）

实现时建议**直接复用** `src/user-video-category/user-video-category.service.ts` 中与条目排序相关的私有方法逻辑（将查询条件里的 `categoryId` 换为 `cataid`、Repository 换为 `cata_content_item` 实体即可），并与 `src/video/classify.service.ts` 的 `changeVideoOrder` / `moveOrder` 保持同一套数字规则。以下为行为摘要，**以代码为准**。

| 项目 | 规则 |
|------|------|
| **常量** | `ORDER_INTERVAL = 1000`（与 `UserVideoCategoryService`、`ClassifyService` 相同）。 |
| **列表展示顺序** | `ORDER BY sort_order ASC`，**同分**时 `ORDER BY relation_id ASC`（与 `listItems` / `listItemsDetailed` 一致）。 |
| **语义** | `sort_order` **越小越靠前**；与 `ClassifyVideo.order`、`user_category_item.sort_order` 同义。 |
| **新增条目（追加到末尾）** | `getNextSortOrderForCategory`：**当前分类下** `MAX(sort_order) + ORDER_INTERVAL`；若尚无行，则为 `0 + ORDER_INTERVAL`（即 **1000**）。视频/专栏批量添加时每条依次取下一个「末尾值」（与现 `addVideosToCategory` / `addColumn` 一致）。 |
| **拖拽调序（`changeItemOrder`）** | 入参为 **`currentIndex` / `newIndex`（从 1 起）**，与现接口一致。先按展示顺序取出「当前条」「目标位条」及邻接条的 `sort_order`，用**中点插入**：`newOrder = ceil((startOrder + endOrder) / 2)`（向目标方向取邻接区间）。若中点与边界相等导致无法插入，则触发 **整表平移**：对**同一 `(user_id, cataid)`** 下所有 **`sort_order >= targetOrder`** 的行执行 **`sort_order += ORDER_INTERVAL`**（对应 `moveOrderLikeClassify`），再重新计算中点。边界情况（移到首条之前、末条之后）与 `newIndex > currentIndex` / `newIndex < currentIndex` 分支与现实现一致。 |
| **并发** | 调序接口使用 **Redis 锁**：现网为 `` `CHANGE_CATEGORY_ITEM_ORDER_LOCK:{categoryId}` ``；切换为 `cata` 后建议改为 **`…:{cataid}`**（或等价 key），**ttl / retry 策略与现实现保持一致**。 |

**回填注意**：对每个 `(user_id, cataid)` 内视频按业务序（如 `ptime` 降序）分配 `sort_order` 时，建议使用 **`1000, 2000, 3000, …`**，与「首条追加为 1000、间隔 1000」的既有规则兼容，避免首次拖拽前就与算法假设冲突。

---

## 四、与 `video_pool` 的关系（双写与一致性）

### 4.1 为什么视频要「两份」

- **`video_pool.cataid` / `catatree`**：历史能力、子树 `LIKE`、移动分类、统计等**仍依赖**。
- **中间表**：**混排、分页、拖拽顺序** 的**单一数据源**（与专栏同表）。

### 4.2 写入原则（实现时必须遵守）

以下操作需 **同事务或明确顺序** 更新 **`video_pool`** 与 **中间表**，避免漂移：

- 视频**移入 / 移出 / 更换**分类（如 `CataService.moveVideosToCata` 等路径）。
- 在分类下**新增 / 移除**视频成员（若产品定义为「进分类即写中间表」）。
- 用户**拖拽排序**：仅更新中间表 **`sort_order`**（`video_pool` 无需因排序而变）。

### 4.3 权威性与对账（可选）

- 短期可约定：**分类归属**以 **`video_pool.cataid`** 为权威，中间表为投影；**顺序**以中间表为准。  
- 上线后周期性 **对账任务**（按 `user_id` / 分表抽样）：`video_pool.cataid` 与中间表 `(user_id, cataid, video)` 是否一致。

---

## 五、存量数据：一次性回填（Backfill）

### 5.1 是否需要同步

- **`cata` 树**：**不需要**同步到中间表。
- **已有视频**：**需要**。中间表初始为空时，混排列表与排序能力不可用或与线上一致；应基于 **`video_pool`** 做 **一次性回填**。

### 5.2 回填逻辑（建议）

1. 按 **`video_pool_*` 分表** 批量扫描（与现有 EntityFactory 分片一致）。
2. 过滤：有效 `userid`、`cataid`、业务需要的 `status`（如排除用户删除）等。
3. 对每个 `(user_id, cataid)` 分组，按 **`ptime` 降序**（或与当前列表默认排序一致）分配 **`sort_order`**，须为 **`1000、2000、3000…`**（**`ORDER_INTERVAL` 步长**），与 §3.4 / `getNextSortOrderForCategory` 一致。
4. 每条视频在插入中间表前：若 Cuplayer **无**对应 **`video_setting`**，则 **新建一行**（与 **`UserVideoCategoryService` 添加视频** 一致），再写 **`cata_content_item`**。
5. **脏数据**：`cataid` 在 `cata_*` 中不存在或不属于该用户的，**跳过并记录**，便于报表修复。

### 5.3 专栏

若线上专栏**尚未**挂 `cata`，回填阶段专栏可为 **0 行**；后续由业务接口写入中间表。

---

## 六、接口与产品能力（实现阶段清单）

**推荐（与前端零改动）**：能力仍挂在现有 **`/user-video-category/*`** 路由下，契约对齐 **`docs/user-video-category-api.md`**；服务端将 **`categoryId` 视为 `cataid`**，树来自 **`cata` 模块/分表**，条目与排序来自 **`cata_content_item`**（新表）。

**列表范围**：按**单个分类 id** 拉取该分类**直接**下的视频与专栏；**不**在一次查询中合并子分类下的资源（与常见「点进哪个文件夹就看哪个文件夹」交互一致）。

| 能力 | 说明 |
|------|------|
| 分类树 / 懒加载 | 读 **`cata_*`**，组装为与原 API 一致的树/列表结构（字段名可保持与现 Swagger 一致）。 |
| 分类下混排列表（分页） | `user_id + cataid`（即请求里的 `categoryId`），中间表 **`WHERE … AND cataid = ?`**，**`ORDER BY sort_order ASC, relation_id ASC`**，再按类型批量拉详情；**无需** 视频表与专栏表 `UNION`。 |
| 添加视频 / 专栏到分类 | 校验归属；视频侧 **无 `video_setting` 则先创建**（同现 `addVideosToCategory`）；再写中间表；**同时**按需更新 `video_pool.cataid` / `catatree`（若产品要求与 Polyv 归类一致）。 |
| 从分类移除成员 | 删中间表行；视频是否清空 `cataid` 由产品定义。 |
| 拖拽排序 | **算法、入参（`currentIndex`/`newIndex` 从 1 起）、Redis 锁与 `moveOrder` 平移**与 **`UserVideoCategoryService.changeItemOrder`** 完全一致（见 §3.4）；仅数据源改为 `cata_content_item`、`categoryId` 改为 `cataid`。 |

若团队更希望 URL 显式带 `cata`，可另增 **`/cata/...`** 别名；非必须。

---

## 七、与 `user_video_category` 的关系（**接口不变、实现切换**）

- **对外**：**不改变**已接入的 **`user-video-category` 系列 HTTP 接口**（路径、Query、Body、响应字段尽量与现网一致），**前端无需改造**。
- **对内**：
  - **分类树**：不再读写表 **`user_video_category`**，改为从 Polyv **`cata_*`** 读取并映射为原接口需要的结构；路径/参数中的 **`categoryId` 即 `cataid`**（与 `video_pool.cataid` 同源）。
  - **成员与排序**：不再读写表 **`user_category_item`**，改为读写新表 **`cata_content_item`**（见第三节）；`relation_id` 等主键可仍按自增生成，对外返回格式保持兼容即可。
- **复用**：继续在 **`UserVideoCategoryModule` / `UserVideoCategoryService`** 中实现上述逻辑即可（或薄 Controller + 内部分层），重点替换 **Repository 数据源**；**详情组装** 可沿用现实现；**排序**须完整保留 **`changeItemOrder` / `getNextSortOrderForCategory` / `moveOrderLikeClassify` / `getItemDetailByIndex`** 等行为（见 **§3.4**），仅将 `categoryId` 换为 `cataid`、条目 ORM 指向 **`cata_content_item`**。

相关文档：`docs/user-video-category-api.md`（**仍作为对外契约参考**；实现改为 cata + `cata_content_item` 后，仅需在文档中注明「数据源已切换」即可）。

---

## 八、风险与待决问题

| 项 | 说明 |
|------|------|
| 双写遗漏 | 所有改 `cataid` 的代码路径必须审计，建议清单 + 集成测试。 |
| Polyv 分表 + Cuplayer 单表 | 回填与对账需注意任务分片与耗时；大表批量插入要控制批次。 |
| `cataid` 与 `userid` 一致性 | 中间表建议始终带 `user_id`，所有写路径校验 **cata 归属**。 |

---

## 九、小结

- **保留 `cata` + `video_pool` 现有归类字段**；**新增 Cuplayer 中间表**表达 **`(user_id, cataid, 资源, sort_order)`**。  
- **混排列表**只查**当前 `cataid`** 下成员，**不**合并子分类。  
- **一次性回填**已有视频到新表；**长期双写**保证与 `video_pool.cataid` 一致。  
- **数据源**上只保留 **`cata` 树 + 新中间表**；**`user_video_category` / `user_category_item` 表可下线**，但 **`/user-video-category/*` 接口可保留**，由其**适配**到新存储，**前端可不改动**。  

本文档为设计说明，**非已实现行为**；落地时以迁移脚本、接口文档与代码为准。
