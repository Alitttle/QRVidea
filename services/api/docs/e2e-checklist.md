# learning-material.e2e-spec.ts 前置数据清单（PQYO-23574）

`test/learning-material.e2e-spec.ts` 是**真连 dev server** 的 e2e，缺环境变量时整组 skip。要真正跑通（含硬断言），按下面准备：

## 1. 环境变量

| 变量 | 说明 |
|---|---|
| `E2E_API_BASE` | 目标后端，如 `http://127.0.0.1:3010`（须是**含本轮代码**的构建：`dist/video-column/watch-learning-material-cache.js` 存在且含 `clearWatchLearningMaterialCacheForColumn*`） |
| `E2E_COLUMN_RID` | 测试专栏 rid（如 `d93d5ed8`）——必须**已上架**且**已配 ≥1 份学习资料**（观看端结构用例现在**硬断言列表非空**） |
| `E2E_COLUMN_ID` | 该专栏 columnId（如 `557`） |
| `E2E_COLUMN_VID` | 该专栏下**已配置「视频自带 PDF」的**视频 `video_pool_id`——D7-3 用例**硬断言**合并结果里同时存在 `source=video` 与 `source=column` 条目。查法：`select cv.video_pool_id, vs.pdf_material_id from classify_video cv join video_setting vs on vs.video_pool_id=cv.video_pool_id where cv.classifyId=<columnId> and vs.pdf_material_id is not null;` |
| `E2E_MATERIAL_IDS` | 可选；≥2 个**真实存在且 status=success 的 PDF** 的 materialId（逗号分隔）。不传则「全量替换」用例直接 return（空过） |
| `E2E_MANAGE_TOKEN` | manage token。可用应用 Redis 临时造（验证后删除）：`redis-cli -h <app-redis> set "<probe-token>" '{"jwtType":"manage","userid":"<专栏所属 userId>","ccUserId":"<同值>"}' ex 1800` |

## 2. 运行

```bash
cd polyv-cuplayer-node
E2E_API_BASE=http://127.0.0.1:<port> E2E_COLUMN_RID=<rid> E2E_COLUMN_ID=<columnId> \
E2E_COLUMN_VID=<vid-自带PDF> E2E_MATERIAL_IDS=<id1,id2> E2E_MANAGE_TOKEN=<token> \
npx jest --config ./test/jest-e2e.json test/learning-material.e2e-spec.ts
```

## 3. 副作用与收尾（务必核对）

- 「开关」用例会先把 `enabled` 置为 false；`afterAll` 会兜底置回 true，观看端用例组另有 `beforeAll` 置 true。跑完请确认 `<rid>.learning_material_enabled = 1`。
- 「全量替换」用例会**改写绑定表**（`video_column_learning_material`，不自动复原）→ 跑完如传了 `E2E_MATERIAL_IDS`，请自行还原为该专栏原有资料。
- 临时 manage token 用完即删。
