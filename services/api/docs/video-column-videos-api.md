# 专栏视频列表接口

## `GET /video-column/:rid/videos`

根据专栏 `rid` 分页获取视频列表（观看端公开接口，要求专栏已上架）。

### Query

| 参数 | 类型 | 默认 | 说明 |
|------|------|------|------|
| `page` | number | 1 | 页码 |
| `pageSize` | number | 10 | 每页数量 |
| `keyword` | string | - | 按视频标题模糊搜索 |
| `includeIntro` | boolean | `false` | 是否返回 `intro` / `describ` 大字段。目录列表请保持默认 `false`，避免响应体过大导致观看页 SSR/网关偶发截断；播放页需要简介时传 `true` |

### 响应 `data`

| 字段 | 说明 |
|------|------|
| `list` | 视频列表（含封面、时长、排序、浏览数等） |
| `total` | 关联视频总数（与 `classify_video` 条数一致） |
| `page` / `pageSize` | 分页信息 |

当 `includeIntro=false` 时，`list[].intro` 与 `list[].describ` 为空字符串。
