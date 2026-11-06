# 前端素材库页面开发提示词（Vue项目）

## 任务概述

开发一个完整的素材库管理页面（Vue项目），允许用户上传、管理和使用各种类型的素材。素材上传到阿里云OSS，由酷播云平台统一保管。

## 支持的素材类型

- **视频（video）**：通过现有的视频上传接口上传，服务端会自动将视频添加到素材库，前端无需特殊处理
- **音频（audio）**：支持常见音频格式（mp3, wav, aac, m4a等）
- **图片（image）**：支持常见图片格式（jpg, jpeg, png, gif, webp等）
- **文档（pdf）**：仅支持PDF格式

## 核心功能模块

1. **素材上传**：支持拖拽上传、点击上传、批量上传
2. **素材列表**：分页展示、类型筛选、分组筛选、关键词搜索
3. **分组管理**：创建、编辑、删除分组（支持多层级树形结构），移动素材到分组
4. **素材操作**：查看详情、编辑信息、删除素材（支持批量）
5. **标签管理**：创建/编辑/删除标签，给素材打标签、移除标签、按标签筛选素材

---

## 接口规范

### 统一响应格式

所有接口返回统一格式：
```typescript
{
  code: number,      // 200表示成功，其他表示失败
  message: string,    // 错误信息（成功时为空字符串）
  data: any          // 响应数据
}
```

### 统一认证要求

所有接口都需要在请求头中携带认证token：
```
Authorization: Bearer {manage-token}
```

---

## 一、上传流程接口

### 1.1 获取上传凭证

**接口：** `GET /cos/get-meterial-credential`

**认证：** 需要 manage-token

**请求参数：** 无

**响应数据：**
```typescript
{
  code: 200,
  message: '',
  data: {
    dir: string,              // 上传目录路径，格式：{userId}/uploadmaterial/YYYYMMDD/
    bucket: string,            // 存储桶名称：'cuplayer-material'
    endpoint: string,          // OSS服务端点
    domain: string,            // 访问域名（用于构建文件访问URL）
    accessKeyId: string,       // 临时访问密钥ID
    accessKeySecret: string,   // 临时访问密钥Secret
    securityToken: string,     // 安全令牌（STS Token）
    expiration: string          // 凭证过期时间
  }
}
```

**说明：**
- 凭证有时效性（通常30分钟），需要在上传前获取
- 使用阿里云OSS SDK进行直传上传
- 上传路径：`${dir}${filename}`（dir已包含末尾斜杠）

---

### 1.2 开始上传（创建上传任务）

**接口：** `POST /material/upload`

**认证：** 需要 manage-token

**请求体：**
```typescript
{
  materials: [
    {
      title: string,                    // 素材名称（必填，1-200字符，与 material.title varchar(200) 同口径）
      filename: string,                 // 文件名称（必填，1-255字符）
      size: number,                     // 文件大小，单位：字节（必填，>=0）
      type: 'audio' | 'image' | 'pdf',  // 素材类型（必填）
      groupId?: number,                 // 分组ID（可选，不传则使用默认分组）
      tag?: string,                     // 标签（可选，最大200字符）
      describ?: string,                 // 描述（可选，最大1000字符）
      fileUrl?: string                  // OSS可访问地址（上传时可为空）
    }
  ]
}
```

**响应数据：**
```typescript
{
  code: 200,
  message: '',
  data: string[]  // 返回素材ID数组，与请求的materials顺序一一对应
}
```

**说明：**
- 支持批量上传，可以一次传入多个素材信息
- 返回的素材ID数组与请求数组顺序一致
- 此时素材状态为 `preuploading`（上传中）

---

### 1.3 上传文件到OSS

**说明：** 此步骤使用阿里云OSS SDK直接上传文件，不是调用后端接口。

**实现要点：**
1. 使用获取到的凭证初始化OSS客户端
2. 上传路径：`${dir}${filename}`（dir已包含末尾斜杠）
3. 监听上传进度，用于显示进度条
4. 上传成功后，获取文件的完整访问URL：`${domain}/${dir}${filename}`

**OSS上传示例（伪代码）：**
```javascript
import OSS from 'ali-oss';

// 初始化OSS客户端
const client = new OSS({
  region: 'cn-qingdao',  // 根据endpoint确定region
  accessKeyId: credential.accessKeyId,
  accessKeySecret: credential.accessKeySecret,
  stsToken: credential.securityToken,
  bucket: credential.bucket,
  endpoint: credential.endpoint
});

// 上传文件
const result = await client.put(
  `${credential.dir}${filename}`,  // objectKey
  file,                              // 文件对象
  {
    progress: (p, c, t) => {
      // p: 已上传字节数
      // c: 当前分片
      // t: 总字节数
      const progress = Math.round((p / t) * 100);
      // 更新上传进度
    }
  }
);

// 上传成功后，构建文件访问URL
const fileUrl = `${credential.domain}/${credential.dir}${filename}`;
```

---

### 1.4 上传心跳

**接口：** `POST /material/upload-heartbeat`

**认证：** 需要 manage-token

**请求体：**
```typescript
{
  materials: [
    {
      materialId: string  // 素材ID
    }
  ]
}
```

**响应数据：**
```typescript
{
  code: 200,
  message: '',
  data: null
}
```

**说明：**
- 上传过程中每10秒发送一次心跳
- 可以批量发送多个素材的心跳
- 使用 `setInterval` 定时发送
- 上传完成后必须清除心跳定时器

---

### 1.5 上传成功回调

**接口：** `POST /material/upload-success`

**认证：** 需要 manage-token

**请求体：**
```typescript
{
  materialId: string,  // 素材ID
  fileUrl: string      // OSS可访问地址（完整的URL，格式：${domain}/${dir}${filename}）
}
```

**响应数据：**
```typescript
{
  code: 200,
  message: '',
  data: null
}
```

**说明：**
- COS上传成功后立即调用此接口
- fileUrl必须是完整的可访问URL
- 调用成功后素材状态变为 `success`

---

### 1.6 上传失败回调

**接口：** `POST /material/upload-fail`

**认证：** 需要 manage-token

**请求体：**
```typescript
{
  materialId: string,      // 素材ID
  failReason?: string      // 失败原因（可选）
}
```

**响应数据：**
```typescript
{
  code: 200,
  message: '',
  data: null
}
```

**说明：**
- COS上传失败时调用此接口
- 建议提供失败原因，便于排查问题
- 调用成功后素材状态变为 `error`

---

### 1.7 取消上传

**接口：** `POST /material/cancel-upload`

**认证：** 需要 manage-token

**请求体：**
```typescript
{
  materialIdList: string[]  // 素材ID数组
}
```

**响应数据：**
```typescript
{
  code: 200,
  message: '',
  data: null
}
```

**说明：**
- 用户主动取消上传时调用
- 支持批量取消
- 需要同时停止OSS上传和清除心跳定时器

---

## 二、素材列表接口

### 2.1 获取素材列表

**接口：** `GET /material/list`

**认证：** 需要 manage-token

**查询参数：**
```typescript
{
  type?: 'video' | 'audio' | 'image' | 'pdf',  // 素材类型（可选）
  groupId?: number,                              // 分组ID（可选）
  keyword?: string,                              // 关键词搜索（可选，搜索标题或文件名）
  page?: number,                                 // 页码（可选，默认1）
  pageSize?: number                              // 每页数量（可选，默认20）
}
```

**响应数据：**
```typescript
{
  code: 200,
  message: '',
  data: {
    list: [
      {
        materialId: string,        // 素材ID
        userid: string,            // 用户ID
        type: 'video' | 'audio' | 'image' | 'pdf',  // 素材类型
        title?: string,            // 标题
        originalFilename: string,  // 原始文件名
        fileSize: number,          // 文件大小（字节）
        fileUrl: string,            // OSS可访问地址
        group_id?: number,         // 分组ID
        groupName?: string,        // 分组名称
        videoPoolId?: string,      // 关联的视频ID（仅视频类型有值）
        mimeType?: string,         // MIME类型
        tags?: { tagId: string; name: string; color?: string }[],  // 素材标签列表
        describ?: string,          // 描述
        ptime?: string,            // 创建时间（ISO 8601格式）
        lmodify?: string,           // 修改时间（ISO 8601格式）
        status?: string            // 状态：preuploading/success/error/deleted
      }
    ],
    total: number,    // 总数
    page: number,     // 当前页码
    pageSize: number  // 每页数量
  }
}
```

---

### 2.2 获取素材详情

**接口：** `GET /material/:materialId`

**认证：** 需要 manage-token

**路径参数：**
- `materialId`: 素材ID

**响应数据：**
```typescript
{
  code: 200,
  message: '',
  data: {
    materialId: string,
    userid: string,
    type: string,
    title?: string,
    originalFilename: string,
    fileSize: number,
    fileUrl: string,
    group_id?: number,
    groupName?: string,
    videoPoolId?: string,
    mimeType?: string,
    tags?: { tagId: string; name: string; color?: string }[],  // 素材标签列表（来自 material_tag）
    describ?: string,
    ptime?: string,
    lmodify?: string
  }
}
```

**说明：** `tags` 为当前素材关联的标签列表，每项含 `tagId`、`name`、`color`，用于详情页展示与编辑标签。

---

### 2.3 更新素材信息

**接口：** `PUT /material/:materialId`

**认证：** 需要 manage-token

**路径参数：**
- `materialId`: 素材ID

**请求体：**
```typescript
{
  title?: string,      // 标题（可选，最大200字符）
  tag?: string,       // 标签（可选，最大200字符）
  describ?: string    // 描述（可选，最大1000字符）
}
```

**响应数据：**
```typescript
{
  code: 200,
  message: '',
  data: null
}
```

---

### 2.4 批量删除素材

**接口：** `DELETE /material/batch`

**认证：** 需要 manage-token

**请求体：**
```typescript
{
  materialIds: string[]  // 素材ID数组
}
```

**响应数据：**
```typescript
{
  code: 200,
  message: '',
  data: null
}
```

**说明：** 删除为软删除，素材状态变为 `deleted`

---

## 三、分组管理接口

分组支持**多层级（树形）结构**：

- **顶层分组**：`parentId` 为空（或不传）表示顶层分组。
- **子分组**：`parentId` 为某个分组的 `id`，表示该分组的子分组。
- **前端推荐用法**：
  - 首次进入页面，调用 `GET /material/group/list`（不带 `parentId`）获取**顶层分组列表**。
  - 展开某个分组时，再调用 `GET /material/group/list?parentId={groupId}` 获取其**直接子分组**，按需懒加载。
  - 若需要按素材类型统计数量，可同时带上 `type` 参数（例如 `image`、`video`）。

### 3.1 创建分组

**接口：** `POST /material/group`

**认证：** 需要 manage-token

**请求体：**
```typescript
{
  name: string,          // 分组名称（必填，1-100字符）
  sortOrder?: number,    // 排序顺序（可选，默认0）
  parentId?: number      // 父级分组ID（可选，不传或为空表示顶层分组）
}
```

**响应数据：**
```typescript
{
  code: 200,
  message: '',
  data: {
    id: number,             // 分组ID
    userid: string,         // 用户ID
    name: string,           // 分组名称
    type: string,           // 分组类型
    sortOrder: number,      // 排序顺序
    parentId?: number,      // 父级分组ID，顶层分组时为 undefined / null
    materialCount?: number, // 素材数量
    childGroupCount?: number, // 子分组数量（直接子分组，不含更深层）
    ptime?: string,         // 创建时间
    lmodify?: string        // 修改时间
  }
}
```

---

### 3.2 获取分组列表

**接口：** `GET /material/group/list`

**认证：** 需要 manage-token

**请求参数：**
```typescript
{
  type?: 'video' | 'audio' | 'image' | 'pdf', // 素材类型（可选，用于统计每个分组下对应类型素材数量）
  parentId?: number                            // 父级分组ID（可选，不传则只返回顶层分组列表）
}
```

**响应数据：**
```typescript
{
  code: 200,
  message: '',
  data: [
    {
      id: number,             // 分组ID
      userid: string,         // 用户ID
      name: string,           // 分组名称
      type: string,           // 分组类型
      sortOrder: number,      // 排序顺序
      parentId?: number,      // 父级分组ID，顶层分组时为 undefined / null
      materialCount?: number, // 素材数量（若传了 type，则为该类型素材的数量）
      childGroupCount?: number, // 子分组数量（直接子分组，不含更深层）
      ptime?: string,         // 创建时间
      lmodify?: string        // 修改时间
    }
  ]
}
```

---

### 3.3 更新分组

**接口：** `PUT /material/group/:groupId`

**认证：** 需要 manage-token

**路径参数：**
- `groupId`: 分组ID

**请求体：**
```typescript
{
  name: string,        // 分组名称（必填，1-100字符）
  sortOrder?: number   // 排序顺序（可选）
}
```

**响应数据：**
```typescript
{
  code: 200,
  message: '',
  data: null
}
```

---

### 3.4 删除分组

**接口：** `DELETE /material/group/:groupId`

**认证：** 需要 manage-token

**路径参数：**
- `groupId`: 分组ID

**响应数据：**
```typescript
{
  code: 200,
  message: '',
  data: null
}
```

**说明：** 删除分组后，该分组下的素材会自动移动到默认分组

---

### 3.5 移动素材到分组

**接口：** `POST /material/move`

**认证：** 需要 manage-token

**请求体：**
```typescript
{
  materialIds: string[],  // 素材ID数组
  groupId: number         // 目标分组ID
}
```

**响应数据：**
```typescript
{
  code: 200,
  message: '',
  data: null
}
```

---

## 四、素材标签接口

素材标签独立于素材的「描述用 tag 字段」，使用独立的标签表（material_tag）与关联表（material_to_tag），支持多标签、标签复用、按标签筛选素材。所有标签接口均需 manage-token。

### 4.1 创建标签

**接口：** `POST /material/tag`

**认证：** 需要 manage-token

**请求体：**
```typescript
{
  name: string,         // 标签名称（必填，1-100字符）
  color?: string        // 标签颜色（可选，如 '#1890ff'，默认 '#1890ff'，最大20字符）
}
```

**响应数据：**
```typescript
{
  code: 200,
  message: '创建标签成功',
  data: {
    tagId: string,      // 标签ID（UUID）
    userid: string,     // 用户ID
    name: string,       // 标签名称
    color?: string,     // 标签颜色
    ptime?: string,     // 创建时间（ISO 8601）
    lmodify?: string    // 修改时间（ISO 8601）
  }
}
```

**失败：** `code: 500`，`message` 为错误说明（如「创建失败」）

---

### 4.2 更新标签

**接口：** `PUT /material/tag/:tagId`

**认证：** 需要 manage-token

**路径参数：**
- `tagId`: 标签ID（UUID）

**请求体：**
```typescript
{
  name?: string,   // 标签名称（可选，1-100字符）
  color?: string   // 标签颜色（可选，最大20字符）
}
```

**响应数据：**
```typescript
{
  code: 200,
  message: '更新成功',
  data: { tagId, userid, name, color?, ptime?, lmodify? }
}
```

**失败：** `code: 500`，`message` 如「标签不存在」「更新失败」

---

### 4.3 删除标签

**接口：** `DELETE /material/tag/:tagId`

**认证：** 需要 manage-token

**路径参数：**
- `tagId`: 标签ID（UUID）

**响应数据：**
```typescript
{
  code: 200,
  message: '删除成功'
}
```

**失败：** `code: 500`，`message` 如「标签不存在」或「标签正在被 N 个素材使用，无法删除」

**说明：** 若该标签已关联任意素材，则不允许删除，需先移除所有关联。

---

### 4.4 获取标签列表

**接口：** `GET /material/tag/list`

**认证：** 需要 manage-token

**查询参数：**
```typescript
{
  page?: number,              // 页码（可选，默认1）
  pageSize?: number,          // 每页数量（可选，默认20）
  name?: string,              // 标签名称模糊搜索（可选）
  includeMaterialCount?: 'Y' | 'N'  // 是否返回每个标签关联的素材数量（可选，默认'N')
}
```

**响应数据：**
```typescript
{
  code: 200,
  message: '',
  data: {
    pageSize: number,
    page: number,
    totalItems: number,
    contents: [
      {
        tagId: string,
        userid: string,
        name: string,
        color?: string,
        ptime?: string,
        lmodify?: string,
        materialCount?: number   // 仅当 includeMaterialCount='Y' 时存在
      }
    ]
  }
}
```

---

### 4.5 获取标签详情

**接口：** `GET /material/tag/:tagId`

**认证：** 需要 manage-token

**路径参数：**
- `tagId`: 标签ID（UUID）

**响应数据：**
```typescript
{
  code: 200,
  message: '',
  data: {
    tagId: string,
    userid: string,
    name: string,
    color?: string,
    ptime?: string,
    lmodify?: string
  }
}
```

**失败：** `code: 500`，`message` 如「标签不存在」

---

### 4.6 给素材打标签

**接口：** `POST /material/tag/add-to-material`

**认证：** 需要 manage-token

**请求体：**
```typescript
{
  materialId: string,   // 素材ID
  tagIds: string[]     // 标签ID数组（至少1个）
}
```

**响应数据：**
```typescript
{
  code: 200,
  message: '打标签成功',
  data: {
    addedCount: number   // 本次新增的标签数量（已存在的不会重复添加）
  }
}
```

**失败：** `code: 500`，`message` 如「素材不存在」「未找到有效标签」「所有标签已存在，无需重复添加」「打标签失败」

素材库「全部」视频列表的 `materialId` 实际是 `video_pool_id`；后端会按 userid 分表查找视频并自动创建素材记录后再打标签。

---

### 4.7 移除素材的标签

**接口：** `POST /material/tag/remove-from-material`

**认证：** 需要 manage-token

**请求体：**
```typescript
{
  materialId: string,   // 素材ID
  tagIds: string[]     // 要移除的标签ID数组（至少1个）
}
```

**响应数据：**
```typescript
{
  code: 200,
  message: '移除成功',
  data: {
    removedCount: number   // 本次移除的标签数量
  }
}
```

**失败：** `code: 500`，`message` 如「素材不存在」「素材没有指定的标签」「移除失败」

---

### 4.8 获取素材的标签列表

**接口：** `GET /material/:materialId/tags`

**认证：** 需要 manage-token

**路径参数：**
- `materialId`: 素材ID

**响应数据：**
```typescript
{
  code: 200,
  message: '',
  data: [
    {
      tagId: string,
      userid: string,
      name: string,
      color?: string,
      ptime?: string,
      lmodify?: string
    }
  ]
}
```

**失败：** `code: 500`，`message` 如「素材不存在或已删除」「获取失败」

**说明：** 用于在素材详情/编辑处展示该素材已打的全部标签。

---

### 4.9 根据标签获取素材列表

**接口：** `GET /material/tag/materials-by-tag`

**认证：** 需要 manage-token

**查询参数：**
```typescript
{
  tagId: string,       // 标签ID（必填）
  page?: number,      // 页码（可选，默认1）
  pageSize?: number   // 每页数量（可选，默认20）
}
```

**响应数据：**
```typescript
{
  code: 200,
  message: '',
  data: {
    list: [
      {
        materialId: string,
        userid: string,
        type: string,
        title?: string,
        originalFilename: string,
        fileSize: number,
        fileUrl: string,
        group_id?: number,
        groupName?: string,
        videoPoolId?: string,
        mimeType?: string,
        describ?: string,
        ptime?: string,
        lmodify?: string,
        status: string
      }
    ],
    total: number,
    page: number,
    pageSize: number
  }
}
```

**失败：** `code: 500`，`message` 如「标签不存在」

**说明：** 用于「按标签筛选」：选择某个标签后，分页展示拥有该标签的素材。

---

### 4.10 批量给素材打同一标签

**接口：** `POST /material/tag/batch-add-to-materials`

**认证：** 需要 manage-token

**请求体：**
```typescript
{
  materialIds: string[],  // 素材ID数组（至少1个）
  tagId: string           // 标签ID
}
```

**响应数据：**
```typescript
{
  code: 200,
  message: '批量打标签成功',
  data: {
    successCount: number   // 本次成功打上该标签的素材数量（已存在则不计入）
  }
}
```

**失败：** `code: 500`，`message` 如「标签不存在」「批量打标签失败」

---

### 4.11 批量移除素材的同一标签

**接口：** `POST /material/tag/batch-remove-from-materials`

**认证：** 需要 manage-token

**请求体：**
```typescript
{
  materialIds: string[],  // 素材ID数组（至少1个）
  tagId: string           // 标签ID
}
```

**响应数据：**
```typescript
{
  code: 200,
  message: '批量移除标签成功',
  data: {
    successCount: number   // 本次移除的关联数量
  }
}
```

**失败：** `code: 500`，`message` 如「批量移除失败」

---

## 五、完整上传流程

**接口：** `POST /material/move`

**认证：** 需要 manage-token

**请求体：**
```typescript
{
  materialIds: string[],  // 素材ID数组
  groupId: number         // 目标分组ID
}
```

**响应数据：**
```typescript
{
  code: 200,
  message: '',
  data: null
}
```

---

## 四、完整上传流程

### 4.1 非视频素材上传流程

```
1. 用户选择文件
   ↓
2. 获取上传凭证 (GET /cos/get-meterial-credential)
   ↓
3. 创建上传任务 (POST /material/upload)
   ↓ 获得 materialId
4. 启动心跳定时器（每10秒发送一次 POST /material/upload-heartbeat）
   ↓
5. 使用OSS SDK上传文件到阿里云OSS
   ↓ 监听上传进度
6. 上传成功/失败
   ↓
   成功 → POST /material/upload-success (清除心跳定时器)
   失败 → POST /material/upload-fail (清除心跳定时器)
```

### 4.2 视频素材处理

视频素材通过现有的视频上传接口上传，服务端会自动将视频添加到素材库。前端无需调用素材上传接口，只需在素材列表中展示视频类型的素材即可。

---

## 六、Vue实现建议

### 5.1 状态管理

建议使用 Vuex 或 Pinia 管理上传状态：

```typescript
interface UploadItem {
  id: string;                    // 临时ID（用于前端追踪）
  file: File;                    // 文件对象
  materialId?: string;           // 服务端返回的素材ID
  title: string;                 // 素材名称
  filename: string;              // 文件名
  size: number;                  // 文件大小
  type: 'audio' | 'image' | 'pdf';
  groupId?: number;              // 分组ID
  tag?: string;                  // 标签
  describ?: string;              // 描述
  status: 'pending' | 'uploading' | 'success' | 'error' | 'cancelled';
  progress: number;              // 上传进度 0-100
  errorMessage?: string;         // 错误信息
  heartbeatTimer?: number;       // 心跳定时器ID
}
```

### 5.2 上传组件实现要点

1. **文件选择器**
   - 支持多选
   - 文件类型验证（音频、图片、PDF）
   - 文件大小限制（建议前端也做限制）

2. **上传进度**
   - 实时显示每个文件的上传进度
   - 显示上传状态（待上传、上传中、成功、失败）

3. **心跳机制**
   - 使用 `setInterval` 每10秒发送一次
   - 上传完成后必须清除定时器
   - 取消上传时也要清除定时器

4. **错误处理**
   - 网络错误重试机制（建议最多重试3次）
   - 用户友好的错误提示
   - 关键错误记录日志

### 5.3 上传流程伪代码

```javascript
async function uploadMaterial(file, options) {
  const uploadItem = {
    id: generateId(),
    file,
    title: options.title || file.name,
    filename: file.name,
    size: file.size,
    type: getMaterialType(file),
    groupId: options.groupId,
    tag: options.tag,
    describ: options.describ,
    status: 'pending',
    progress: 0
  };

  try {
    // 1. 获取上传凭证
    const credentialRes = await api.getMaterialCredential();
    if (credentialRes.code !== 200) {
      throw new Error('获取上传凭证失败');
    }
    const credential = credentialRes.data;

    // 2. 创建上传任务
    const uploadRes = await api.materialUpload({
      materials: [{
        title: uploadItem.title,
        filename: uploadItem.filename,
        size: uploadItem.size,
        type: uploadItem.type,
        groupId: uploadItem.groupId,
        tag: uploadItem.tag,
        describ: uploadItem.describ
      }]
    });

    if (uploadRes.code !== 200) {
      throw new Error(uploadRes.message || '创建上传任务失败');
    }

    uploadItem.materialId = uploadRes.data[0];
    uploadItem.status = 'uploading';

    // 3. 启动心跳
    const heartbeatTimer = setInterval(() => {
      api.materialUploadHeartbeat({
        materials: [{ materialId: uploadItem.materialId }]
      });
    }, 10000);
    uploadItem.heartbeatTimer = heartbeatTimer;

    // 4. 上传文件到OSS
    const fileUrl = await uploadToOSS(file, credential, (progress) => {
      uploadItem.progress = progress;
    });

    // 5. 清除心跳
    clearInterval(heartbeatTimer);
    uploadItem.heartbeatTimer = null;

    // 6. 通知上传成功
    await api.materialUploadSuccess({
      materialId: uploadItem.materialId,
      fileUrl
    });

    uploadItem.status = 'success';
    uploadItem.progress = 100;

  } catch (error) {
    // 清除心跳
    if (uploadItem.heartbeatTimer) {
      clearInterval(uploadItem.heartbeatTimer);
      uploadItem.heartbeatTimer = null;
    }

    // 通知上传失败
    if (uploadItem.materialId) {
      await api.materialUploadFail({
        materialId: uploadItem.materialId,
        failReason: error.message
      });
    }

    uploadItem.status = 'error';
    uploadItem.errorMessage = error.message;
  }
}
```

### 5.4 列表展示建议

1. **分页加载**
   - 使用分页器或无限滚动
   - 支持页码跳转

2. **筛选和搜索**
   - 类型筛选（视频、音频、图片、PDF）
   - 分组筛选
   - 关键词搜索（防抖处理）

3. **素材卡片**
   - 图片/视频：显示缩略图
   - 音频：显示音频图标
   - PDF：显示PDF图标
   - 显示文件名、大小、上传时间
   - 悬停显示操作按钮

### 5.5 标签功能实现建议

1. **标签管理**
   - 标签列表：调用 `GET /material/tag/list`，支持分页与名称搜索；`includeMaterialCount=Y` 可展示每个标签下的素材数
   - 创建/编辑/删除：使用 `POST /material/tag`、`PUT /material/tag/:tagId`、`DELETE /material/tag/:tagId`
   - 删除前若接口返回「正在被 N 个素材使用」，可提示用户先移除关联或改用「移除标签」操作

2. **素材与标签关联**
   - 素材详情/编辑页：`GET /material/:materialId/tags` 获取该素材的标签，以标签形式展示并可移除
   - 打标签：弹窗或下拉多选已有标签（来自 tag/list），调用 `POST /material/tag/add-to-material`（支持一次选多个标签）
   - 列表多选后批量打同一标签：`POST /material/tag/batch-add-to-materials`；批量移除同一标签：`POST /material/tag/batch-remove-from-materials`

3. **按标签筛选**
   - 侧栏或筛选区展示当前用户标签列表，点击某标签后调用 `GET /material/tag/materials-by-tag?tagId=xxx&page=1&pageSize=20` 展示该标签下的素材列表（分页）

4. **数据结构**
   - 标签对象含 `tagId`、`name`、`color`，可用于展示彩色标签；列表项可带 `materialCount` 便于展示「该标签下素材数」

---

## 七、注意事项

1. **视频素材**：视频通过现有视频上传接口上传，服务端自动添加到素材库，前端无需特殊处理

2. **文件大小限制**：建议前端做合理限制
   - 图片：建议最大 50MB
   - 音频：建议最大 200MB
   - PDF：建议最大 100MB

3. **并发上传**：支持同时上传多个文件，但建议限制并发数（如最多5个），避免过多请求

4. **凭证管理**：上传凭证有时效性（通常30分钟），如果上传时间较长，可能需要重新获取凭证

5. **心跳机制**：心跳间隔为10秒，如果上传时间很短（<10秒），可能不需要发送心跳

6. **错误处理**：所有接口调用都需要 try-catch 包裹，网络错误需要重试机制

7. **素材标签**：素材的「标签」使用独立接口（四、素材标签接口），与素材详情的 `tag` 字段不同；标签可多选、可复用，删除标签前需确保无素材关联（或先移除关联）

8. **响应式设计**：页面需要适配不同屏幕尺寸

9. **性能优化**：
   - 图片缩略图使用CDN加速
   - 列表虚拟滚动（如果数据量大）
   - 防抖处理搜索输入
   - 懒加载图片

---

## 八、开发检查清单

- [ ] 文件上传组件实现
- [ ] 上传进度显示
- [ ] 心跳机制实现
- [ ] 错误处理完善
- [ ] 素材列表展示
- [ ] 分页功能
- [ ] 筛选和搜索
- [ ] 分组管理
- [ ] 素材操作（编辑、删除、移动）
- [ ] **标签管理**：标签列表、创建/编辑/删除标签
- [ ] **素材打标签**：单个素材打标签/移除标签、获取素材的标签列表
- [ ] **按标签筛选**：按标签查看素材列表（materials-by-tag）
- [ ] **批量标签**：多选素材后批量打同一标签、批量移除同一标签
- [ ] 响应式设计
- [ ] 性能优化
- [ ] 错误日志记录
- [ ] 用户友好提示
