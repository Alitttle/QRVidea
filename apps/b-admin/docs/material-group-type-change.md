## 素材分组按素材类型隔离改造说明

### 1. 变更背景

- 之前：`material_group` 表和接口中的分组 `type` 表示“分组类型”（`default` / `custom`），前端只拿一个公共的分组树。
- 现在：`type` 改为表示 **素材类型**，与素材表保持一致：
  - `video`：视频
  - `audio`：音频
  - `image`：图片
  - `pdf`：PDF 文件

**效果**：不同素材类型拥有各自独立的分组树：

- 在“图片”素材页，只能看到图片分组；
- 在“文档(PDF)”页，只能看到 PDF 分组；
- 同名分组可以在不同素材类型下分别存在（互不影响）。

---

### 2. 接口变更总览（前端重点关注）

- `GET /material/group/list`
  - 新要求：**前端应带上 `type`（素材类型）参数**，否则会拿到所有类型混在一起的分组。
  - 返回字段 `type` 的含义从“分组类型”改为“素材类型”。

- `POST /material/group`
  - 创建 **顶层分组** 时，必须指定 `type`（素材类型）。
  - 创建 **子分组** 时不需要传 `type`，会自动继承父分组的 `type`。
  - 分组重名判断调整为：**同一用户 + 同一素材类型 + 同一父级** 下名称唯一。

- `POST /material/upload`
  - 若上传时传 `groupId`，后端会校验：该分组的 `type` 必须与素材的 `type` 一致，否则该条素材上传会被视为失败。

- `POST /material/move`
  - 移动素材到分组时，所有素材的 `type` 必须与目标分组的 `type` 一致，否则返回错误。

---

### 3. 分组列表接口：`GET /material/group/list`

**请求示例：**

```http
GET /material/group/list?type=image&parentId=123
```

**请求参数（Query，使用 `GetGroupListDto`）：**

- `type?: MaterialType`
  - 枚举：`video` | `audio` | `image` | `pdf`
  - 用于按素材类型过滤分组。
  - 建议：前端在不同素材类型页面 **必传** 对应的类型。
- `parentId?: number`
  - 不传：只返回顶层分组（`parentId IS NULL`）。
  - 传入某分组 id：返回该分组的直接子分组。

**返回字段（`MaterialGroupResponseDto` 核心字段）：**

- `id: number` 分组 id
- `userid: string` 用户 id
- `name: string` 分组名称
- `type: MaterialType` **素材类型**（video/audio/image/pdf）
- `parentId?: number` 父级分组 id（顶层为 `null` / 未返回）
- `materialCount?: number` 当前分组下素材数量（会按 `type` 过滤统计）
- `childGroupCount?: number` 当前分组的直接子分组数量

> 前端使用建议：  
> 根据当前页面的素材类型（例如“图片页”），统一使用：
>
> - `GET /material/group/list?type=image` 加载顶层分组；
> - 展开某个分组时带上 `parentId` 获取子分组；
> - 不要混用不同素材类型的分组树。

---

### 4. 创建分组接口：`POST /material/group`

**请求体（`CreateMaterialGroupDto`）：**

- `name: string` 分组名称
- `sortOrder?: number` 排序（默认 0）
- `parentId?: number` 父级分组 id，不传则为顶层分组
- `type?: MaterialType`
  - **顶层分组**：**必填**，表示该分组属于哪种素材类型。
  - **子分组**：前端可不传（后端会自动继承父分组的 `type`）。

**后端规则：**

1. 顶层分组必须指定素材类型
   - `parentId` 未传且 `type` 未传 → 返回失败：
   - `message: '分组素材类型不能为空'`

2. 子分组自动继承父分组素材类型
   - 若传了 `parentId`：
     - 后端会查询父分组并设置 `type = parentGroup.type`；
     - 即使前端 body 里传了 `type`，也会被忽略，以父分组为准。

3. 分组名称唯一性规则
   - 唯一性范围：**同一用户 + 同一素材类型 + 同一父级分组**。
   - 若存在重名分组 → 返回失败：
   - `message: '分组名称已存在'`

**前端使用建议：**

- 新建**顶层分组**：
  - 不需要用户手动选择素材类型，可直接用当前页面的素材类型上下文填充 `type`，例如：
    - 图片页：`type = 'image'`
    - 文档页：`type = 'pdf'`
- 新建**子分组**：
  - 只需传 `parentId` 和 `name` 即可，`type` 让后端自动继承。

---

### 5. 上传素材接口：`POST /material/upload`

**请求体（`UploadMaterialDto` → `materials: UploadMaterialItemDto[]`）：**

核心字段：

- `type: MaterialType` 素材类型（必填）
- `groupId?: number` 目标分组 id（可选）

**新校验逻辑：**

- 若传了 `groupId`，后端将校验：
  1. 分组存在且属于当前用户；
  2. `group.type === materialItem.type`。
- 若不满足上述条件，该条素材会被视为上传失败（结果数组中对应位置为 `null`）。

**前端使用建议：**

- 素材上传弹窗中，分组选择树应来自相同 `type` 的分组列表：
  - 例如图片上传页：只显示 `type = image` 的分组。
- 若后端返回列表中某元素为 `null`，应提示用户：
  - “分组不存在或与素材类型不匹配，请重新选择分组”。

---

### 6. 移动素材到分组接口：`POST /material/move`

**请求体（`MoveMaterialDto`）：**

- `materialIds: string[]` 待移动的素材 id 列表
- `groupId: number` 目标分组 id

**新校验逻辑：**

1. 目标分组是否存在且属于当前用户：
   - 不存在 → `message: '目标分组不存在'`

2. 所有素材的类型是否与目标分组素材类型一致：
   - 若存在 `material.type !== targetGroup.type` 的情况 → 返回失败：
   - `message: '目标分组与素材类型不匹配'`
   - 不执行任何移动操作。

**前端使用建议：**

- 移动素材时，目标分组列表必须来自当前素材类型的分组树：
  - 例如，在“图片素材列表”中，移动目标只允许选择 `type = image` 的分组。
- 对上述错误 message 做友好提示：
  - `"目标分组不存在"` → “目标分组不存在或已被删除”。
  - `"目标分组与素材类型不匹配"` → “不能把该类型素材移动到此分组，请选择同类型分组”。

---

### 7. 与素材列表接口的协同：`GET /material/list`

**请求参数（`GetMaterialListDto`，仅列出核心）：**

- `type: MaterialType` **必填**
- `groupId?: number`
- 其它：`keyword`, `page`, `pageSize` 等。

**说明：**

- 行为保持不变：先按 `type` 过滤素材，再可选按 `groupId` 过滤。
- 分组改造后，我们保证：
  - 某素材的 `groupId` 所在分组，其 `type` 与素材 `type` 一致。

**前端建议：**

- 列表页请求时，务必携带当前素材类型：
  - `GET /material/list?type=image&groupId=xxx&page=1&pageSize=20`

---

### 8. 前端改造 Checklist

**分组相关：**

- [ ] 所有调用 `GET /material/group/list` 的地方，增加 `type` 参数（从当前页面上下文获取）。
- [ ] 分别在视频/音频/图片/PDF 页面，只加载各自类型的分组树。
- [ ] 创建分组：
  - 顶层：传 `type = 当前页面素材类型`；
  - 子分组：仅传 `parentId`，不传 `type`。

**上传 & 移动：**

- [ ] 上传素材选择分组时，只展示当前素材类型的分组。
- [ ] 移动素材时，目标分组也只展示当前素材类型的分组。
- [ ] 处理以下错误 message 并提示用户：
  - `"分组素材类型不能为空"`
  - `"分组名称已存在"`
  - `"目标分组不存在"`
  - `"目标分组与素材类型不匹配"`

如前端在接入过程中需要接口示例或 mock 数据，可以根据以上说明补充，也可以再找后端同学补充对应的接口文档或 swagger 链接。
