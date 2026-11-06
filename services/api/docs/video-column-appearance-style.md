# 专栏外观风格字段（appearanceStyle）

PQYO-22908 需求1：专栏级外观风格，决定观看页模版与配色。契约见 FeatureWorkspace `docs/execution-plan.md` §1 / §2 与根 `CONTEXT.md` D3 / D4。

## 枚举

| 展示标签 | 枚举值（camelCase） | 观看页 `data-theme`（kebab） |
|---|---|---|
| 白色 | `white` | `white` |
| 深蓝 | `deepBlue` | `deep-blue` |
| 红色 | `red` | `red` |
| 金色 | `gold` | `gold` |
| 白色(滑动切换) | `whiteSlide` | `white-slide` |

## DB

`db/video-column-appearance-style.sql`：`video_column` 新增 `appearance_style` varchar(20) NOT NULL DEFAULT `'whiteSlide'`。
存量行不回填；服务端读取路径对 `null`/缺省/未知值一律归一为 `'whiteSlide'`（D4）。

## 接口变化

### `POST /video-column/create`

请求体新增可选字段：

| 字段 | 类型 | 说明 |
|---|---|---|
| `appearanceStyle` | string | 枚举之一；`@IsOptional + @IsIn` 校验；缺省落 `white`（新建默认，D4） |

### `POST /video-column/:id/update`

请求体新增可选字段 `appearanceStyle`（同上校验）；不传代表不修改。

### `GET /video-column/:rid`（管理端 detail 与观看端共用）

响应 `data` 新增：

| 字段 | 类型 | 说明 |
|---|---|---|
| `appearanceStyle` | string | 已归一的外观风格枚举值；存量/异常数据返回 `whiteSlide` |

### `GET /video-column/list`

响应 `data.list[]` 同步带出已归一的 `appearanceStyle`。

## 观看端消费

`cuplayer-watch` 以 `appearanceStyle` 映射根节点 `data-theme`（SSR 直出）；`whiteSlide` 走旧版滑动切换模版（零改动），其余 4 值渲染新模版并挂 `--col-*` 主题令牌（D5 / D6）。
